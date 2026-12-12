package engine

import (
	"fmt"
	"io"
	"net/http"
	"strconv"
	"strings"
	"testing"
)

// redirects answers /a-b-c by redirecting with a, then b, then c, and says what
// arrived at the end.
func redirects(t *testing.T) string {
	return serve(t, func(w http.ResponseWriter, r *http.Request) {
		statuses := strings.TrimPrefix(r.URL.Path, "/")
		if statuses == "" {
			body, _ := io.ReadAll(r.Body)
			fmt.Fprintf(w, "%s %q %s", r.Method, body, r.Header.Get("Content-Type"))
			return
		}
		first, rest, _ := strings.Cut(statuses, "-")
		status, err := strconv.Atoi(first)
		if err != nil {
			t.Error(err)
			return
		}
		http.Redirect(w, r, "/"+rest, status)
	}).URL
}

func TestKeepsAQueryThroughRedirects(t *testing.T) {
	server := redirects(t)
	send := func(method, path string) string {
		return mustSend(t, Request{
			Method:  method,
			URL:     server + path,
			Headers: []Header{{"Content-Type", "application/json"}},
			Body:    `{"q":1}`,
		}).Body
	}
	kept := `QUERY "{\"q\":1}" application/json`
	for _, path := range []string{"/", "/301", "/302", "/307", "/308", "/301-307-302"} {
		if got := send(MethodQuery, path); got != kept {
			t.Errorf("%s: %s", path, got)
		}
	}
	for _, path := range []string{"/303", "/303-307", "/301-303"} {
		if got := send(MethodQuery, path); !strings.HasPrefix(got, `GET ""`) {
			t.Errorf("%s: %s", path, got)
		}
	}
	// other methods are left to net/http
	if got := send("POST", "/302"); !strings.HasPrefix(got, `GET ""`) {
		t.Errorf("POST: %s", got)
	}
}
