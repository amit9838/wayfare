package main

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"wayfare/internal/engine"
)

func TestCancellingIsNotAFailure(t *testing.T) {
	release := make(chan struct{})
	server := httptest.NewServer(http.HandlerFunc(func(http.ResponseWriter, *http.Request) { <-release }))
	defer server.Close()
	defer close(release) // runs before the server closes

	ctx, cancel := context.WithCancel(context.Background())
	time.AfterFunc(20*time.Millisecond, cancel)

	if _, err := new(RequestService).Send(ctx, "", engine.Request{URL: server.URL}); err != nil {
		t.Error(err)
	}
}
