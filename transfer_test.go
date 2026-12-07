package main

import (
	"path/filepath"
	"testing"

	"wayfare/internal/storage"
)

func TestExportThenImport(t *testing.T) {
	dir := t.TempDir()
	s := &CollectionService{store: storage.Store{Dir: filepath.Join(dir, "collections")}}
	if _, err := s.List(); err != nil {
		t.Fatal(err)
	}
	request := storage.Request{Name: "List", Method: "GET", URL: "http://a.test"}
	if _, err := s.Create(storage.DefaultCollection, "users", request); err != nil {
		t.Fatal(err)
	}

	file := filepath.Join(dir, "out.json")
	out, err := s.exportTo(storage.DefaultCollection, file)
	if err != nil || out.Requests != 1 {
		t.Fatal(out, err)
	}
	in, err := s.importFrom(file)
	if err != nil || in.Requests != 1 || in.Collection != storage.DefaultCollection+" 2" {
		t.Fatal(in, err)
	}
	all, err := s.List()
	if err != nil || len(all.Requests) != 2 {
		t.Fatal(all, err)
	}
}
