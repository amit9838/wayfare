package main

import (
	"context"
	"errors"

	"github.com/wailsapp/wails/v3/pkg/application"

	"wayfare/internal/engine"
)

// RequestService sends the user's requests.
type RequestService struct {
	sender engine.Sender
}

// Send sends a request and returns the response. Cancelling the call in the
// frontend cancels ctx, which stops the request.
func (s *RequestService) Send(ctx context.Context, request engine.Request) (engine.Response, error) {
	response, err := s.sender.Send(ctx, request)
	// The frontend has stopped listening, and an error returned now would be
	// logged on both sides as a failure.
	if errors.Is(ctx.Err(), context.Canceled) {
		return engine.Response{}, nil
	}
	return response, err
}

// ChooseFile asks the user for a file to send and returns its path, or "" if
// they chose none.
func (s *RequestService) ChooseFile() (string, error) {
	return application.Get().Dialog.OpenFile().
		SetTitle("Choose a file to send").
		CanChooseFiles(true).
		PromptForSingleSelection()
}
