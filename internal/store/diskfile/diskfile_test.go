package diskfile

import (
	"os"
	"path/filepath"
	"runtime"
	"testing"
)

func TestOpenFolderCreatesAPrivateFolder(t *testing.T) {
	dir := filepath.Join(t.TempDir(), "a", "b")
	root, err := OpenFolder(dir)
	if err != nil {
		t.Fatal(err)
	}
	defer root.Close()
	info, err := os.Stat(dir)
	if err != nil {
		t.Fatal(err)
	}
	if runtime.GOOS != "windows" && info.Mode().Perm() != 0o700 {
		t.Errorf("got %v", info.Mode().Perm())
	}
}

func TestWriteReplacesTheFileAndLeavesNoTemporaryOne(t *testing.T) {
	dir := t.TempDir()
	root, err := OpenFolder(dir)
	if err != nil {
		t.Fatal(err)
	}
	defer root.Close()
	for _, text := range []string{"first", "second"} {
		if err := Write(root, "f.json", []byte(text)); err != nil {
			t.Fatal(err)
		}
	}
	got, err := os.ReadFile(filepath.Join(dir, "f.json"))
	if err != nil || string(got) != "second" {
		t.Errorf("got %q, %v", got, err)
	}
	if _, err := os.Stat(filepath.Join(dir, "f.json.tmp")); !os.IsNotExist(err) {
		t.Errorf("the temporary file is still there: %v", err)
	}
	info, err := os.Stat(filepath.Join(dir, "f.json"))
	if err != nil {
		t.Fatal(err)
	}
	if runtime.GOOS != "windows" && info.Mode().Perm() != 0o600 {
		t.Errorf("got %v", info.Mode().Perm())
	}
}

func TestWriteStaysInsideTheFolder(t *testing.T) {
	root, err := OpenFolder(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	defer root.Close()
	if err := Write(root, "../outside.json", []byte("x")); err == nil {
		t.Error("wrote outside the folder")
	}
}
