package main

import (
	"errors"
	"fmt"
	"os"
	"sync"

	"github.com/wailsapp/wails/v3/pkg/application"

	"wayfare/internal/environment"
	"wayfare/internal/postman"
)

// EnvironmentService keeps the user's environments.
type EnvironmentService struct {
	store environment.Store
	mu    sync.Mutex // calls arrive at the same time, and names must not collide
}

// List returns every environment.
func (s *EnvironmentService) List() (environment.Listing, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.store.List()
}

// Create makes an empty environment.
func (s *EnvironmentService) Create(name string) (environment.Environment, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.store.Create(name)
}

// Duplicate saves a copy of an environment, under a name that is free.
func (s *EnvironmentService) Duplicate(id string) (environment.Environment, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	e, err := s.store.Get(id)
	if err != nil {
		return environment.Environment{}, err
	}
	if e.ID == "" {
		return environment.Environment{}, errors.New("that environment is gone")
	}
	e.Name += " copy"
	return s.store.Add(e)
}

// Save writes over an environment.
func (s *EnvironmentService) Save(e environment.Environment) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.store.Save(e)
}

// Delete removes an environment.
func (s *EnvironmentService) Delete(id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.store.Delete(id)
}

// EnvironmentTransfer is what an export or an import did. Name is "" if the user
// chose no file.
type EnvironmentTransfer struct {
	ID   string `json:"id"`
	Name string `json:"name"`
	Path string `json:"path"`
}

// Export asks where, and writes an environment there as Postman does.
func (s *EnvironmentService) Export(id string) (EnvironmentTransfer, error) {
	e, err := s.get(id)
	if err != nil {
		return EnvironmentTransfer{}, err
	}
	path, err := application.Get().Dialog.SaveFile().
		SetFilename(e.ID+".postman_environment.json").
		AddFilter("Postman environment", "*.json").
		CanCreateDirectories(true).
		PromptForSingleSelection()
	if err != nil || path == "" {
		return EnvironmentTransfer{}, err
	}
	return exportEnvironment(e, path)
}

// Import asks for a Postman environment and saves it as a new one.
func (s *EnvironmentService) Import() (EnvironmentTransfer, error) {
	path, err := application.Get().Dialog.OpenFile().
		SetTitle("Import a Postman environment").
		CanChooseFiles(true).
		AddFilter("Postman environment", "*.json").
		PromptForSingleSelection()
	if err != nil || path == "" {
		return EnvironmentTransfer{}, err
	}
	return s.importFrom(path)
}

func (s *EnvironmentService) get(id string) (environment.Environment, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	e, err := s.store.Get(id)
	if err == nil && e.ID == "" {
		err = errors.New("that environment is gone")
	}
	return e, err
}

func exportEnvironment(e environment.Environment, path string) (EnvironmentTransfer, error) {
	data, err := postman.EncodeEnvironment(e)
	if err != nil {
		return EnvironmentTransfer{}, err
	}
	// it holds keys, so a new file is the user's alone
	if err := os.WriteFile(path, data, 0o600); err != nil {
		return EnvironmentTransfer{}, fmt.Errorf("write the file: %w", err)
	}
	return EnvironmentTransfer{ID: e.ID, Name: e.Name, Path: path}, nil
}

func (s *EnvironmentService) importFrom(path string) (EnvironmentTransfer, error) {
	data, err := readImport(path)
	if err != nil {
		return EnvironmentTransfer{}, err
	}
	decoded, err := postman.DecodeEnvironment(data)
	if err != nil {
		return EnvironmentTransfer{}, err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	added, err := s.store.Add(decoded)
	if err != nil {
		return EnvironmentTransfer{}, err
	}
	return EnvironmentTransfer{ID: added.ID, Name: added.Name, Path: path}, nil
}
