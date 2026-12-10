package diskfile

import (
	"errors"
	"fmt"
	"io/fs"
	"os"
	"strings"
)

// PerCollection is a folder that holds one file for each collection, named
// after it, such as the history or the runs kept.
type PerCollection struct {
	Dir string
	// Extension ends each file's name: ".json".
	Extension string
	// What names the files in errors: "the history".
	What string
}

func (p PerCollection) nameOf(collection string) (string, error) {
	if collection == "" || strings.ContainsAny(collection, `/\`) {
		return "", fmt.Errorf("%q is not a collection", collection)
	}
	return collection + p.Extension, nil
}

func (p PerCollection) open() (*os.Root, error) {
	root, err := OpenFolder(p.Dir)
	if err != nil {
		return nil, fmt.Errorf("open the folder of %s: %w", p.What, err)
	}
	return root, nil
}

// Read returns a collection's file, or nil if it has none yet.
func (p PerCollection) Read(collection string) ([]byte, error) {
	name, err := p.nameOf(collection)
	if err != nil {
		return nil, err
	}
	root, err := p.open()
	if err != nil {
		return nil, err
	}
	defer root.Close()
	data, err := root.ReadFile(name)
	if errors.Is(err, fs.ErrNotExist) {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("read %s: %w", p.What, err)
	}
	return data, nil
}

// Write replaces a collection's file whole.
func (p PerCollection) Write(collection string, data []byte) error {
	name, err := p.nameOf(collection)
	if err != nil {
		return err
	}
	root, err := p.open()
	if err != nil {
		return err
	}
	defer root.Close()
	if err := Write(root, name, data); err != nil {
		return fmt.Errorf("write %s: %w", p.What, err)
	}
	return nil
}

// Remove deletes a collection's file, whatever it holds; none is fine.
func (p PerCollection) Remove(collection string) error {
	name, err := p.nameOf(collection)
	if err != nil {
		return err
	}
	root, err := p.open()
	if err != nil {
		return err
	}
	defer root.Close()
	if err := root.Remove(name); err != nil && !errors.Is(err, fs.ErrNotExist) {
		return fmt.Errorf("clear %s: %w", p.What, err)
	}
	return nil
}

// Rename moves the file of a collection that has been renamed; none is fine.
func (p PerCollection) Rename(from, to string) error {
	old, err := p.nameOf(from)
	if err != nil {
		return err
	}
	next, err := p.nameOf(to)
	if err != nil {
		return err
	}
	root, err := p.open()
	if err != nil {
		return err
	}
	defer root.Close()
	if err := root.Rename(old, next); err != nil && !errors.Is(err, fs.ErrNotExist) {
		return fmt.Errorf("move %s: %w", p.What, err)
	}
	return nil
}
