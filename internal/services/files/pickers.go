// Package files is how the services reach the user's files: the system's file
// pickers, and reading and writing what they chose.
package files

import (
	"errors"
	"fmt"
	"io"
	"os"

	"github.com/wailsapp/wails/v3/pkg/application"

	"wayfare/internal/formats/envtransfer"
)

// Kind is what a file picker offers: the name of a kind of file, and the
// extension its files end with. The zero value offers any file.
type Kind struct {
	Label     string
	Extension string // with its dot: ".json"
}

// PostmanCollection is a collection in Postman's format (v2.1).
var PostmanCollection = Kind{Label: "Postman collection", Extension: ".json"}

// EnvironmentFile is an environment in one of the formats it is exported in.
func EnvironmentFile(format envtransfer.Format) Kind {
	return Kind{Label: format.Label() + " environment", Extension: format.Extension()}
}

// PickToOpen asks the user for a file to read, of a kind; "" if none was chosen.
func PickToOpen(title string, kind Kind) (string, error) {
	dialog := application.Get().Dialog.OpenFile().
		SetTitle(title).
		CanChooseFiles(true)
	if kind.Extension != "" {
		dialog.AddFilter(kind.Label, "*"+kind.Extension)
	}
	return dialog.PromptForSingleSelection()
}

// PickToSave asks the user where to write a file of a kind, suggesting a
// name; "" if none was chosen.
func PickToSave(name string, kind Kind) (string, error) {
	return application.Get().Dialog.SaveFile().
		SetFilename(name).
		AddFilter(kind.Label, "*"+kind.Extension).
		CanCreateDirectories(true).
		PromptForSingleSelection()
}

// The largest file that is imported.
const maxImport = 50 << 20

// WriteExport writes a file to where the user chose to export it. perm is
// 0o600 for a file that holds keys, so that a new one is the user's alone.
func WriteExport(path string, data []byte, perm os.FileMode) error {
	if err := os.WriteFile(path, data, perm); err != nil {
		return fmt.Errorf("write the file: %w", err)
	}
	return nil
}

// ReadImport reads a file to be imported, unless it is too large.
func ReadImport(path string) ([]byte, error) {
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
