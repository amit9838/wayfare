package main

import (
	"sync"

	"wayfare/internal/storage"
)

// CollectionService keeps the user's saved requests.
type CollectionService struct {
	store storage.Store
	mu    sync.Mutex // calls arrive at the same time, and file names must not collide
}

// List returns everything that has been saved.
func (s *CollectionService) List() (storage.Collections, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.store.List()
}

// Create saves a new request in a folder; "" is the top.
func (s *CollectionService) Create(folder string, request storage.Request) (storage.Saved, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.store.Create(folder, request)
}

// Update writes over a saved request. Its name is left as it is.
func (s *CollectionService) Update(path string, request storage.Request) (storage.Saved, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.store.Update(path, request)
}

// Rename changes a saved request's name.
func (s *CollectionService) Rename(path, name string) (storage.Saved, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.store.Rename(path, name)
}

// Delete removes a saved request.
func (s *CollectionService) Delete(path string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.store.Delete(path)
}

// Move puts a saved request in another folder; "" is the top.
func (s *CollectionService) Move(path, folder string) (storage.Saved, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.store.Move(path, folder)
}

// RenameFolder renames a folder and returns its new name.
func (s *CollectionService) RenameFolder(folder, name string) (string, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.store.RenameFolder(folder, name)
}

// DeleteFolder removes a folder's requests, and the folder if that empties it.
func (s *CollectionService) DeleteFolder(folder string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.store.DeleteFolder(folder)
}
