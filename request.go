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
	// returned as a value, so that the screen gets its parts and not one line
	var failure *engine.Failure
	if errors.As(err, &failure) {
		return engine.Response{Failure: failure}, nil
	}
	return response, err
}

// StoredCookie is one that is kept; the jar tells no more about it.
type StoredCookie struct {
	Name  string `json:"name"`
	Value string `json:"value"`
}

// StoredCookies are those that would be sent to an address.
type StoredCookies struct {
	Site    string         `json:"site"` // their domain, empty if there are none
	Cookies []StoredCookie `json:"cookies"`
}

// Cookies says what a collection's jar would send to an address.
func (s *RequestService) Cookies(collection, address string) StoredCookies {
	stored := StoredCookies{Cookies: []StoredCookie{}}
	if jar, u := s.cookies.applying(collection, address); jar != nil {
		stored.Site = siteOf(u)
		for _, c := range jar.Cookies(u) {
			stored.Cookies = append(stored.Cookies, StoredCookie{c.Name, c.Value})
		}
	}
	return stored
}

// RemoveCookie forgets the cookies of one name that would be sent to an address.
func (s *RequestService) RemoveCookie(collection, address, name string) error {
	if jar, u := s.cookies.applying(collection, address); jar != nil {
		return jar.remove(u, name)
	}
	return nil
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
