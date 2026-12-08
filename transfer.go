package main

import (
	"errors"
	"fmt"
	"io"
	"os"
	"strings"

	"github.com/wailsapp/wails/v3/pkg/application"

	"wayfare/internal/postman"
)

// The largest file that is imported.
const maxImport = 50 << 20

// Transfer is what an export or an import did. Collection is "" if the user
// chose no file.
type Transfer struct {
	Collection string   `json:"collection"`
	Requests   int      `json:"requests"`
	Path       string   `json:"path"`
	Notes      []string `json:"notes"` // what could not be brought over
}

// Export asks where, and writes a collection there for Postman and others.
func (s *CollectionService) Export(collection string) (Transfer, error) {
	path, err := application.Get().Dialog.SaveFile().
		SetFilename(collection+".postman_collection.json").
		AddFilter("Postman collection", "*.json").
		CanCreateDirectories(true).
		PromptForSingleSelection()
	if err != nil || path == "" {
		return Transfer{}, err
	}
	return s.exportTo(collection, path)
}

func (s *CollectionService) exportTo(collection, path string) (Transfer, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	tree, problems, err := s.store.Read(collection)
	if err != nil {
		return Transfer{}, err
	}
	data, err := postman.Encode(tree)
	if err != nil {
		return Transfer{}, err
	}
	if err := os.WriteFile(path, data, 0o644); err != nil {
		return Transfer{}, fmt.Errorf("write the file: %w", err)
	}
	done := Transfer{Collection: collection, Path: path, Requests: len(tree.Requests), Notes: []string{}}
	for _, folder := range tree.Folders {
		done.Requests += len(folder.Requests)
	}
	if len(problems) > 0 {
		done.Notes = append(done.Notes, "Left out, as they could not be read: "+strings.Join(problems, "; "))
	}
	return done, nil
}

// Import asks for a Postman collection and saves it as a new collection.
func (s *CollectionService) Import() (Transfer, error) {
	path, err := application.Get().Dialog.OpenFile().
		SetTitle("Import a Postman collection").
		CanChooseFiles(true).
		AddFilter("Postman collection", "*.json").
		PromptForSingleSelection()
	if err != nil || path == "" {
		return Transfer{}, err
	}
	return s.importFrom(path)
}

// readImport reads a file to be imported, unless it is too large.
func readImport(path string) ([]byte, error) {
	file, err := os.Open(path)
	if err != nil {
		return nil, fmt.Errorf("open the file: %w", err)
	}
	defer file.Close()
	data, err := io.ReadAll(io.LimitReader(file, maxImport+1))
	if err != nil {
		return nil, fmt.Errorf("read the file: %w", err)
	}
	if len(data) > maxImport {
		return nil, errors.New("the file is larger than 50 MB")
	}
	return data, nil
}

func (s *CollectionService) importFrom(path string) (Transfer, error) {
	data, err := readImport(path)
	if err != nil {
		return Transfer{}, err
	}
	tree, notes, err := postman.Decode(data)
	if err != nil {
		return Transfer{}, err
	}

	s.mu.Lock()
	defer s.mu.Unlock()
	name, err := s.store.Add(tree)
	if err != nil {
		return Transfer{}, err
	}
	done := Transfer{Collection: name, Path: path, Requests: len(tree.Requests), Notes: notes}
	for _, folder := range tree.Folders {
		done.Requests += len(folder.Requests)
	}
	return done, nil
}
