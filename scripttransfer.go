package main

import (
	"errors"
	"fmt"
	"os"
	"strings"

	"github.com/wailsapp/wails/v3/pkg/application"

	"wayfare/internal/postman"
	"wayfare/internal/storage"
)

// ScriptTransfer is what an export or an import of scripts did. Path is "" if
// the user chose no file.
type ScriptTransfer struct {
	Path    string   `json:"path"`
	Request string   `json:"request"` // the request of the file the scripts came from
	Scripts Scripts  `json:"scripts"`
	Notes   []string `json:"notes"` // what could not be brought over
}

// ExportRequest asks where, and writes a request there with its scripts, as a
// Postman collection of one request. Its token is not part of it.
func (s *RequestService) ExportRequest(request storage.Request) (ScriptTransfer, error) {
	path, err := application.Get().Dialog.SaveFile().
		SetFilename(request.Name+".postman_collection.json").
		AddFilter("Postman collection", "*.json").
		CanCreateDirectories(true).
		PromptForSingleSelection()
	if err != nil || path == "" {
		return ScriptTransfer{}, err
	}
	return exportRequestTo(request, path)
}

func exportRequestTo(request storage.Request, path string) (ScriptTransfer, error) {
	data, err := postman.Encode(storage.Tree{Name: request.Name, Requests: []storage.Request{request}})
	if err != nil {
		return ScriptTransfer{}, err
	}
	if err := os.WriteFile(path, data, 0o644); err != nil {
		return ScriptTransfer{}, fmt.Errorf("write the file: %w", err)
	}
	notes := []string{}
	if strings.Contains(request.Pre+request.Tests, "wa.") {
		notes = append(notes, "Scripts that use wa.* run only in Wayfare. Use pm.* where a script must run in Postman too.")
	}
	return ScriptTransfer{Path: path, Request: request.Name, Scripts: Scripts{Pre: request.Pre, Tests: request.Tests}, Notes: notes}, nil
}

// ImportScripts asks for a Postman collection and returns the scripts of the
// request in it that is named as name, or of the only one there is.
func (s *RequestService) ImportScripts(name string) (ScriptTransfer, error) {
	path, err := application.Get().Dialog.OpenFile().
		SetTitle("Import scripts from a Postman collection").
		CanChooseFiles(true).
		AddFilter("Postman collection", "*.json").
		PromptForSingleSelection()
	if err != nil || path == "" {
		return ScriptTransfer{}, err
	}
	return importScriptsFrom(path, name)
}

func importScriptsFrom(path, name string) (ScriptTransfer, error) {
	data, err := readImport(path)
	if err != nil {
		return ScriptTransfer{}, err
	}
	tree, notes, err := postman.Decode(data)
	if err != nil {
		return ScriptTransfer{}, err
	}
	requests := allRequests(tree)
	var found []storage.Request
	for _, r := range requests {
		if strings.EqualFold(r.Name, name) {
			found = append(found, r)
		}
	}
	if len(found) == 0 && len(requests) == 1 {
		found = requests
	}
	if len(found) == 0 {
		names := make([]string, 0, len(requests))
		for _, r := range requests {
			names = append(names, r.Name)
		}
		if len(names) == 0 {
			return ScriptTransfer{}, errors.New("the file has no requests")
		}
		return ScriptTransfer{}, fmt.Errorf("the file has several requests and none is named %q: %s", name, strings.Join(names, ", "))
	}
	chosen := found[0]
	if strings.TrimSpace(chosen.Pre) == "" && strings.TrimSpace(chosen.Tests) == "" {
		return ScriptTransfer{}, fmt.Errorf("the request %q in the file has no scripts", chosen.Name)
	}
	return ScriptTransfer{Path: path, Request: chosen.Name, Scripts: Scripts{Pre: chosen.Pre, Tests: chosen.Tests}, Notes: notes}, nil
}

// allRequests are all the requests of a tree, those in folders after the rest.
func allRequests(tree storage.Tree) []storage.Request {
	all := append([]storage.Request{}, tree.Requests...)
	for _, folder := range tree.Folders {
		all = append(all, folder.Requests...)
	}
	return all
}
