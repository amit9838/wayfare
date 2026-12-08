package main

import (
	"context"
	"errors"
	"net/url"

	"github.com/wailsapp/wails/v3/pkg/application"

	"wayfare/internal/engine"
	"wayfare/internal/environment"
)

// RequestService sends the user's requests.
type RequestService struct {
	sender       engine.Sender
	cookies      *cookieJars
	environments environment.Store
}

// values are the variables of an environment, given by its ID.
func (s *RequestService) values(id string) (map[string]string, error) {
	e, err := s.environments.Get(id)
	if err != nil {
		return nil, err
	}
	return e.Values(), nil
}

// Send fills in an environment's variables, sends the request with the cookies
// of its collection, and returns the response. Cancelling the call in the
// frontend cancels ctx, which stops the request.
func (s *RequestService) Send(ctx context.Context, collection, environmentID string, request engine.Request) (engine.Response, error) {
	values, err := s.values(environmentID)
	if err != nil {
		return engine.Response{}, err
	}
	request = engine.Fill(request, values)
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

// applying is cookieJars.applying for an address that may hold variables.
func (s *RequestService) applying(collection, environmentID, address string) (*siteJar, *url.URL, error) {
	values, err := s.values(environmentID)
	if err != nil {
		return nil, nil, err
	}
	jar, u := s.cookies.applying(collection, engine.FillText(address, values))
	return jar, u, nil
}

// Cookies says what a collection's jar would send to an address.
func (s *RequestService) Cookies(collection, environmentID, address string) (StoredCookies, error) {
	stored := StoredCookies{Cookies: []StoredCookie{}}
	jar, u, err := s.applying(collection, environmentID, address)
	if jar != nil {
		stored.Site = siteOf(u)
		for _, c := range jar.Cookies(u) {
			stored.Cookies = append(stored.Cookies, StoredCookie{c.Name, c.Value})
		}
	}
	return stored, err
}

// RemoveCookie forgets the cookies of one name that would be sent to an address.
func (s *RequestService) RemoveCookie(collection, environmentID, address, name string) error {
	jar, u, err := s.applying(collection, environmentID, address)
	if jar != nil {
		return jar.remove(u, name)
	}
	return err
}

// ClearCookies forgets a collection's cookies for the domain of an address.
func (s *RequestService) ClearCookies(collection, environmentID, address string) error {
	jar, u, err := s.applying(collection, environmentID, address)
	if jar != nil {
		jar.forget(siteOf(u))
	}
	return err
}

// ChooseFile asks the user for a file to send and returns its path, or "" if
// they chose none.
func (s *RequestService) ChooseFile() (string, error) {
	return application.Get().Dialog.OpenFile().
		SetTitle("Choose a file to send").
		CanChooseFiles(true).
		PromptForSingleSelection()
}
