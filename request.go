package main

import (
	"context"
	"errors"

	"github.com/wailsapp/wails/v3/pkg/application"

	"wayfare/internal/engine"
)

// RequestService sends the user's requests.
type RequestService struct {
	sender  engine.Sender
	cookies *cookieJars
}

// Send sends a request with the cookies of its collection, and returns the
// response. Cancelling the call in the
// frontend cancels ctx, which stops the request.
func (s *RequestService) Send(ctx context.Context, collection string, request engine.Request) (engine.Response, error) {
	jar, err := s.cookies.of(collection)
	if err != nil {
		return engine.Response{}, err
	}
	request.Jar = jar
	response, err := s.sender.Send(ctx, request)
	// The frontend has stopped listening, and an error returned now would be
	// logged on both sides as a failure.
	if errors.Is(ctx.Err(), context.Canceled) {
		return engine.Response{}, nil
	}
	return response, err
}

// CookieSite returns the domain of the cookies that would be sent to an
// address, or "" if there are none.
func (s *RequestService) CookieSite(collection, address string) string {
	if jar, u := s.cookies.applying(collection, address); jar != nil {
		return siteOf(u)
	}
	return ""
}

// ClearCookies forgets a collection's cookies for the domain of an address.
func (s *RequestService) ClearCookies(collection, address string) {
	if jar, u := s.cookies.applying(collection, address); jar != nil {
		jar.forget(siteOf(u))
	}
}

// ChooseFile asks the user for a file to send and returns its path, or "" if
// they chose none.
func (s *RequestService) ChooseFile() (string, error) {
	return application.Get().Dialog.OpenFile().
		SetTitle("Choose a file to send").
		CanChooseFiles(true).
		PromptForSingleSelection()
}
