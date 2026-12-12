package diskfile

import "testing"

func files(t *testing.T) PerCollection {
	return PerCollection{Dir: t.TempDir(), Extension: ".json", What: "the history"}
}

func TestPerCollectionReadsNothingBeforeAWrite(t *testing.T) {
	data, err := files(t).Read("Blog")
	if data != nil || err != nil {
		t.Errorf("got %q, %v", data, err)
	}
}

func TestPerCollectionKeepsEachCollectionApart(t *testing.T) {
	p := files(t)
	if err := p.Write("Blog", []byte("blog")); err != nil {
		t.Fatal(err)
	}
	if err := p.Write("Shop", []byte("shop")); err != nil {
		t.Fatal(err)
	}
	got, err := p.Read("Blog")
	if err != nil || string(got) != "blog" {
		t.Errorf("got %q, %v", got, err)
	}
}

func TestPerCollectionRenamesAndRemoves(t *testing.T) {
	p := files(t)
	if err := p.Write("Blog", []byte("blog")); err != nil {
		t.Fatal(err)
	}
	if err := p.Rename("Blog", "Posts"); err != nil {
		t.Fatal(err)
	}
	if got, _ := p.Read("Posts"); string(got) != "blog" {
		t.Errorf("got %q after the rename", got)
	}
	if err := p.Remove("Posts"); err != nil {
		t.Fatal(err)
	}
	if got, _ := p.Read("Posts"); got != nil {
		t.Errorf("got %q after the remove", got)
	}
	// a collection with no file yet
	if err := p.Rename("None", "Other"); err != nil {
		t.Error(err)
	}
	if err := p.Remove("None"); err != nil {
		t.Error(err)
	}
}

func TestPerCollectionRefusesANameThatIsAPath(t *testing.T) {
	for _, name := range []string{"", "../x", `a\b`} {
		if err := files(t).Write(name, []byte("x")); err == nil {
			t.Errorf("wrote %q", name)
		}
	}
}

func TestPerCollectionKeepsJSONOfOneVersion(t *testing.T) {
	type file struct {
		Version int      `json:"version"`
		Names   []string `json:"names"`
	}
	p := PerCollection{Dir: t.TempDir(), Extension: ".json", What: "the names"}

	var none file
	if err := p.ReadJSON("a", 1, &none); err != nil || none.Names != nil {
		t.Fatalf("before a write: %+v, %v", none, err)
	}
	if err := p.WriteJSON("a", file{1, []string{"x"}}); err != nil {
		t.Fatal(err)
	}
	var got file
	if err := p.ReadJSON("a", 1, &got); err != nil || len(got.Names) != 1 || got.Names[0] != "x" {
		t.Errorf("got %+v, %v", got, err)
	}
	// a later format is refused, not read as this one
	if err := p.ReadJSON("a", 2, &got); err == nil {
		t.Error("read a file of another version")
	}
}
