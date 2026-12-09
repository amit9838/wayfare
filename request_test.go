package main

import (
	"context"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"
	"time"

	"wayfare/internal/engine"
	"wayfare/internal/environment"
)

func TestCancellingIsNotAFailure(t *testing.T) {
	release := make(chan struct{})
	server := httptest.NewServer(http.HandlerFunc(func(http.ResponseWriter, *http.Request) { <-release }))
	defer server.Close()
	defer close(release) // runs before the server closes

	ctx, cancel := context.WithCancel(context.Background())
	time.AfterFunc(20*time.Millisecond, cancel)

	if _, err := new(RequestService).Send(ctx, "", "", engine.Request{URL: server.URL}); err != nil {
		t.Error(err)
	}
}

func TestSendsAnEnvironmentsVariables(t *testing.T) {
	var got string
	server := httptest.NewServer(http.HandlerFunc(func(_ http.ResponseWriter, r *http.Request) {
		got = r.URL.Path + " " + r.Header.Get("Authorization")
	}))
	defer server.Close()
	store := environment.Store{Dir: t.TempDir()}
	local, err := store.Create("Local")
	if err != nil {
		t.Fatal(err)
	}
	local.Variables = []environment.Variable{{Key: "base", Value: server.URL}, {Key: "token", Value: "abc"}}
	if err := store.Save(local); err != nil {
		t.Fatal(err)
	}
	s := &RequestService{environments: store}
	request := engine.Request{URL: "{{base}}/users", Token: "{{token}}"}

	if _, err := s.Send(context.Background(), "", local.ID, request); err != nil || got != "/users Bearer abc" {
		t.Errorf("sent %q, %v", got, err)
	}
	got = ""
	response, err := s.Send(context.Background(), "", "", request)
	if err != nil || got != "" || response.Failure == nil || response.Failure.Kind != engine.FailureVariable {
		t.Errorf("with no environment: sent %q, failure %v, %v", got, response.Failure, err)
	}
}

func TestExportsAndImportsAnEnvironment(t *testing.T) {
	s := &EnvironmentService{store: environment.Store{Dir: t.TempDir()}}
	local, err := s.Create("Local")
	if err != nil {
		t.Fatal(err)
	}
	local.Variables = []environment.Variable{{Key: "token", Value: "abc"}}
	path := filepath.Join(t.TempDir(), "local.json")
	if _, err := exportEnvironment(local, path); err != nil {
		t.Fatal(err)
	}
	done, err := s.importFrom(path)
	if err != nil || done.Name != "Local 2" {
		t.Fatalf("got %+v, %v", done, err)
	}
	if got, err := s.get(done.ID); err != nil || got.Values()["token"] != "abc" {
		t.Errorf("got %+v, %v", got, err)
	}
}

func TestRunTests(t *testing.T) {
	result := new(RequestService).RunTests(`test('ok', () => expect(response.status).toBe(200))`, engine.Response{Status: 200, Line: "200 OK"})
	if result.Error != "" || len(result.Tests) != 1 || !result.Tests[0].Passed {
		t.Errorf("result = %+v", result)
	}
}
