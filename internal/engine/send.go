// Package engine sends HTTP requests and reports what happened. It knows
// nothing about the app, so a command line tool can use it too.
package engine

import (
	"context"
	"errors"
	"fmt"
	"io"
	"maps"
	"net/http"
	"net/http/httptrace"
	"net/url"
	"regexp"
	"slices"
	"strings"
	"time"
)

const (
	// Timeout is how long a whole send may take, redirects and body included.
	Timeout = 30 * time.Second
	// MaxBody is the most of a response body that is kept.
	MaxBody = 5 << 20

	userAgent = "Wayfare"
)

// Header is one header line.
type Header struct {
	Key   string `json:"key"`
	Value string `json:"value"`
}

// Request is what to send.
type Request struct {
	Method  string   `json:"method"`
	URL     string   `json:"url"`
	Headers []Header `json:"headers"`
	// Encoding picks which of Body, Fields and File is sent. Empty means Body.
	Encoding Encoding `json:"encoding"`
	Body     string   `json:"body"`
	Fields   []Field  `json:"fields"`
	File     string   `json:"file"` // a path
	// Token, if set, is sent as a bearer token.
	Token string `json:"token"`
}

// Response is what came back. Any status counts, 404 and 500 included.
type Response struct {
	Status  int      `json:"status"`
	Line    string   `json:"line"` // for example "200 OK"
	Headers []Header `json:"headers"`
	Body    string   `json:"body"`
	// Host is who answered, after any redirects, and URL the address it
	// answered at, without any user name or password.
	Host string `json:"host"`
	URL  string `json:"url"`
	// Size is the length of the whole body in bytes, after decompression.
	Size      int64 `json:"size"`
	Truncated bool  `json:"truncated"` // Body holds only the first MaxBody bytes
	// Duration is in milliseconds, from the start until the body was read.
	Duration float64  `json:"duration"`
	Timing   []Timing `json:"timing"`
}

// Send sends the request and reads the response. The error means that no
// complete response arrived.
func Send(ctx context.Context, r Request) (Response, error) {
	transport := http.DefaultTransport.(*http.Transport).Clone()
	// A new connection every time, so that each send times every phase.
	transport.DisableKeepAlives = true
	return send(ctx, r, transport)
}

func send(ctx context.Context, r Request, transport http.RoundTripper) (Response, error) {
	ctx, cancel := context.WithTimeout(ctx, Timeout)
	defer cancel()

	trace := newRecorder()
	req, err := build(httptrace.WithClientTrace(ctx, trace.hooks()), r)
	if err != nil {
		return Response{}, err
	}

	res, err := (&http.Client{Transport: transport}).Do(req)
	if err != nil {
		return Response{}, explain(err)
	}
	defer res.Body.Close()

	body, err := io.ReadAll(io.LimitReader(res.Body, MaxBody))
	if err != nil {
		return Response{}, explain(fmt.Errorf("read response: %w", err))
	}
	// Count what is not kept, so that Size is the real size.
	rest, err := io.Copy(io.Discard, res.Body)
	if err != nil {
		return Response{}, explain(fmt.Errorf("read response: %w", err))
	}
	timing, duration := trace.finish()

	answered := *res.Request.URL
	answered.User = nil

	response := Response{
		Status:    res.StatusCode,
		Line:      res.Status,
		Headers:   []Header{},
		Body:      string(body),
		Host:      answered.Host,
		URL:       answered.String(),
		Size:      int64(len(body)) + rest,
		Truncated: rest > 0,
		Duration:  duration,
		Timing:    timing,
	}
	for _, key := range slices.Sorted(maps.Keys(res.Header)) {
		for _, value := range res.Header[key] {
			response.Headers = append(response.Headers, Header{key, value})
		}
	}
	return response, nil
}

var variable = regexp.MustCompile(`\{\{[^{}]*\}\}`)

func build(ctx context.Context, r Request) (*http.Request, error) {
	// Variables cannot be filled in yet; never send one as it is written.
	// The body is left alone, where braces may be meant.
	parts := []string{r.URL, r.Token}
	for _, h := range r.Headers {
		parts = append(parts, h.Key, h.Value)
	}
	for _, part := range parts {
		if name := variable.FindString(part); name != "" {
			return nil, fmt.Errorf("unresolved variable %s", name)
		}
	}

	address := strings.TrimSpace(r.URL)
	if address == "" {
		return nil, errors.New("enter a URL")
	}
	if !strings.Contains(address, "://") {
		address = "http://" + address
	}
	u, err := url.Parse(address)
	if err != nil {
		return nil, fmt.Errorf("invalid URL: %w", err)
	}
	if u.Scheme != "http" && u.Scheme != "https" {
		return nil, fmt.Errorf("unsupported scheme %q", u.Scheme)
	}
	if u.Host == "" {
		return nil, errors.New("the URL has no host")
	}
	u.RawQuery = escapeQuery(u.RawQuery)

	body, contentType, err := encodeBody(r)
	if err != nil {
		return nil, err
	}
	req, err := http.NewRequestWithContext(ctx, r.Method, u.String(), body)
	if err != nil {
		return nil, fmt.Errorf("invalid request: %w", err)
	}

	for _, h := range r.Headers {
		switch {
		case h.Key == "":
		case strings.EqualFold(h.Key, "Host"):
			req.Host = h.Value // net/http ignores a Host header
		default:
			req.Header.Add(h.Key, h.Value)
		}
	}
	// A multipart body can only be read with the boundary it was built with, so
	// its type replaces any the headers give.
	if contentType != "" && (r.Encoding == EncodingMultipart || req.Header.Get("Content-Type") == "") {
		req.Header.Set("Content-Type", contentType)
	}
	if req.Header.Get("User-Agent") == "" {
		req.Header.Set("User-Agent", userAgent)
	}
	if r.Token != "" {
		req.Header.Set("Authorization", "Bearer "+r.Token)
	}
	return req, nil
}

// escapeQuery encodes the bytes that cannot go on the wire, such as spaces,
// and keeps everything else as the user typed it.
func escapeQuery(query string) string {
	var b strings.Builder
	for _, c := range []byte(query) {
		if c <= ' ' || c >= 0x7f {
			fmt.Fprintf(&b, "%%%02X", c)
		} else {
			b.WriteByte(c)
		}
	}
	return b.String()
}

// explain puts a timeout, or a connection cut short, in plain words.
func explain(err error) error {
	switch {
	case errors.Is(err, context.DeadlineExceeded):
		return fmt.Errorf("timed out: %w", err)
	case errors.Is(err, io.EOF), errors.Is(err, io.ErrUnexpectedEOF):
		return fmt.Errorf("the connection closed before a complete response arrived: %w", err)
	}
	return err
}
