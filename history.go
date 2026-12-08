package main

import (
	"sync"

	"wayfare/internal/history"
)

// HistoryService keeps what has been sent, for each collection.
type HistoryService struct {
	store history.Store
	mu    sync.Mutex // calls arrive at the same time, and each rewrites a file
}

// List returns a collection's entries, the newest first.
func (s *HistoryService) List(collection string) ([]history.Entry, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.store.List(collection)
}

// Add records a send. Its secrets are left out.
func (s *HistoryService) Add(collection string, entry history.Entry) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.store.Add(collection, entry)
}

// Delete removes one entry.
func (s *HistoryService) Delete(collection string, id int) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.store.Delete(collection, id)
}

// Clear removes a collection's history.
func (s *HistoryService) Clear(collection string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.store.Clear(collection)
}

// rename moves a renamed collection's history with it.
func (s *HistoryService) rename(from, to string) error {
	if s == nil {
		return nil
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.store.Rename(from, to)
}

// drop forgets a deleted collection's history, so that a later one of the same
// name does not get it.
func (s *HistoryService) drop(collection string) error {
	if s == nil {
		return nil
	}
	return s.Clear(collection)
}
