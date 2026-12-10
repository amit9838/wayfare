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
