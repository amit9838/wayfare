package main

import (
	"github.com/wailsapp/wails/v3/pkg/application"

	"wayfare/internal/envtransfer"
)

// fileKind is what a file picker offers: the name of a kind of file, and the
// extension its files end with. The zero value offers any file.
type fileKind struct {
	label     string
	extension string // with its dot: ".json"
}

// postmanCollection is a collection in Postman's format (v2.1).
var postmanCollection = fileKind{"Postman collection", ".json"}

// environmentFile is an environment in one of the formats it is exported in.
func environmentFile(format envtransfer.Format) fileKind {
	return fileKind{format.Label() + " environment", format.Extension()}
}

// pickFileToOpen asks the user for a file to read, of a kind; "" if none was chosen.
func pickFileToOpen(title string, kind fileKind) (string, error) {
	dialog := application.Get().Dialog.OpenFile().
		SetTitle(title).
		CanChooseFiles(true)
	if kind.extension != "" {
		dialog.AddFilter(kind.label, "*"+kind.extension)
	}
	return dialog.PromptForSingleSelection()
}

// pickFileToSave asks the user where to write a file of a kind, suggesting a
// name; "" if none was chosen.
func pickFileToSave(name string, kind fileKind) (string, error) {
	return application.Get().Dialog.SaveFile().
		SetFilename(name).
		AddFilter(kind.label, "*"+kind.extension).
		CanCreateDirectories(true).
		PromptForSingleSelection()
}
