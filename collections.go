package main

import (
	"log"
	"sync"

	"wayfare/internal/storage"
)

// CollectionService keeps the user's saved requests.
type CollectionService struct {
	store   storage.Store
	cookies *cookieJars
	history *HistoryService
	runs    *RunService
	mu      sync.Mutex // calls arrive at the same time, and file names must not collide
}

// List returns everything that has been saved.
func (s *CollectionService) List() (storage.Library, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.store.List()
}

// CreateCollection makes an empty collection and returns its name.
func (s *CollectionService) CreateCollection(name string) (string, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.store.CreateCollection(name)
}

// RenameCollection renames a collection.
func (s *CollectionService) RenameCollection(collection, name string) (string, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	next, err := s.store.RenameCollection(collection, name)
	if err == nil {
		s.cookies.rename(collection, next)
		// the collection has its new name whether or not this works
		if err := s.history.rename(collection, next); err != nil {
			log.Printf("rename %s: %v", collection, err)
		}
		if err := s.runs.rename(collection, next); err != nil {
			log.Printf("rename the runs of %s: %v", collection, err)
		}
	}
	return next, err
}

// DeleteCollection removes a collection's requests, and the collection if that
// empties it.
func (s *CollectionService) DeleteCollection(collection string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	err := s.store.DeleteCollection(collection)
	if err == nil {
		s.cookies.drop(collection)
		if err := s.history.drop(collection); err != nil {
			log.Printf("delete %s: %v", collection, err)
		}
		if err := s.runs.drop(collection); err != nil {
			log.Printf("delete the runs of %s: %v", collection, err)
		}
	}
	return err
}

// CreateFolder makes an empty folder in a collection.
func (s *CollectionService) CreateFolder(collection, name string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.store.CreateFolder(collection, name)
}

// Create saves a new request in a collection; folder "" is its top.
func (s *CollectionService) Create(collection, folder string, request storage.Request) (storage.Saved, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.store.Create(collection, folder, request)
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

// Move puts a saved request in another folder of its collection; "" is its top.
func (s *CollectionService) Move(path, folder string) (storage.Saved, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.store.Move(path, folder)
}

// Delete removes a saved request.
func (s *CollectionService) Delete(path string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.store.Delete(path)
}

// RenameFolder renames a folder, given as collection/folder.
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
