package main

import "path/filepath"

// appFolders are where the app keeps its files: under wayfare/ in the user's
// config folder.
type appFolders struct {
	Settings    string // a file
	Collections string
	// Environments sit beside the collections, not inside them: people put
	// collections in Git, and environments hold keys.
	Environments string
	History      string
	Runs         string
}

// foldersIn gives the app's folders inside a config folder.
func foldersIn(configDir string) appFolders {
	root := filepath.Join(configDir, "wayfare")
	return appFolders{
		Settings:     filepath.Join(root, "settings.json"),
		Collections:  filepath.Join(root, "collections"),
		Environments: filepath.Join(root, "environments"),
		History:      filepath.Join(root, "history"),
		Runs:         filepath.Join(root, "runs"),
	}
}
