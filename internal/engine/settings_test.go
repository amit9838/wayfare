package engine

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestGivesUpAfterTheTimeout(t *testing.T) {
	release := make(chan struct{})
	server := serve(t, func(http.ResponseWriter, *http.Request) { <-release })
	t.Cleanup(func() { close(release) }) // runs before the server closes

	_, err := new(Sender).Send(context.Background(), Request{URL: server.URL, Timeout: 1})
	if err == nil || !strings.HasPrefix(err.Error(), "No complete response") {
		t.Errorf("got %v", err)
	}
}

func TestChecksCertificatesUnlessToldNotTo(t *testing.T) {
	server := httptest.NewTLSServer(http.HandlerFunc(func(http.ResponseWriter, *http.Request) {}))
	t.Cleanup(server.Close) // its certificate is signed by no one we know

	for _, reuse := range []bool{false, true} {
		sender := new(Sender)
		send := func(skip bool) error {
			_, err := sender.Send(context.Background(), Request{URL: server.URL, SkipVerify: skip, Reuse: reuse})
			return err
		}
		if send(false) == nil {
			t.Errorf("reuse %v: the certificate was accepted", reuse)
		}
		if err := send(true); err != nil {
			t.Errorf("reuse %v: %v", reuse, err)
		}
		// not over the connection that was opened without checking
		if send(false) == nil {
			t.Errorf("reuse %v: accepted after an unchecked send", reuse)
		}
	}
}
