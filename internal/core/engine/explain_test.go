package engine

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestSaysWhyInPlainWords(t *testing.T) {
	untrusted := httptest.NewTLSServer(http.NotFoundHandler())
	t.Cleanup(untrusted.Close)
	gone := httptest.NewServer(http.NotFoundHandler())
	gone.Close()
	release := make(chan struct{})
	slow := serve(t, func(http.ResponseWriter, *http.Request) { <-release })
	t.Cleanup(func() { close(release) })

	for kind, test := range map[FailureKind]struct {
		request  Request
		says     string
		attempts int
	}{
		FailureTimeout: {Request{URL: slow.URL, Timeout: 1}, "within 1 s", 1},
		// the same certificate would come again, so it is not retried
		FailureCertificate: {Request{URL: untrusted.URL, Retries: 1}, "could not be verified", 1},
		FailureConnect:     {Request{URL: gone.URL, Retries: 1}, "could not be reached", 2},
		FailureHost:        {Request{URL: "http://nothing.invalid"}, "nothing.invalid", 1},
	} {
		_, err := new(Sender).Send(context.Background(), test.request)
		var failure *Failure
		if !errors.As(err, &failure) || failure.Kind != kind || failure.Attempts != test.attempts || !strings.Contains(failure.Message, test.says) {
			t.Errorf("%s: got %+v", kind, failure)
		}
	}
}
