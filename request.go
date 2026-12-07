package main

import (
	"context"

	"wayfare/internal/engine"
)

// RequestService sends the user's requests.
type RequestService struct{}

// Send sends a request and returns the response. Cancelling the call in the
// frontend cancels ctx, which stops the request.
func (s *RequestService) Send(ctx context.Context, request engine.Request) (engine.Response, error) {
	return engine.Send(ctx, request)
}
