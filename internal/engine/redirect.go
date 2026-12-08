package engine

import (
	"errors"
	"net/http"
)

// MethodQuery asks like GET, with its question in the body (RFC 10008).
const MethodQuery = "QUERY"

const maxRedirects = 10

// followRedirect keeps a QUERY a QUERY, body and all, through a 301, 302, 307
// or 308, as RFC 10008 asks; a 303 turns it into a GET. net/http would turn it
// into a GET on 301 and 302 too, and having dropped the body once, never sends
// it again.
func followRedirect(next *http.Request, via []*http.Request) error {
	// net/http's own limit, which setting this function replaces
	if len(via) >= maxRedirects {
		return errors.New("stopped after 10 redirects")
	}
	first, last := via[0], via[len(via)-1]
	if last.Method != MethodQuery || next.Response.StatusCode == http.StatusSeeOther {
		return nil
	}
	next.Method = MethodQuery
	if first.GetBody == nil {
		return nil
	}
	body, err := first.GetBody()
	if err != nil {
		return err
	}
	next.Body, next.GetBody, next.ContentLength = body, first.GetBody, first.ContentLength
	for _, header := range []string{"Content-Type", "Content-Encoding", "Content-Language"} {
		if values := first.Header.Values(header); len(values) > 0 {
			next.Header[header] = values
		}
	}
	return nil
}
