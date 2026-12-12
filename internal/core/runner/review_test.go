package runner

import (
	"slices"
	"testing"

	"wayfare/internal/core/engine"
)

func TestScriptUsesSeesPlainNamesOnly(t *testing.T) {
	sets, local, reads := scriptUses(`
		const body = wa.response.json();
		wa.environment.set('post_id', body.id);
		pm.collectionVariables.set("token", body.token);
		pm.globals.set(` + "`seen`" + `, 1);
		wa.variables.set('once', 2);
		wa.environment.set(` + "`id_${n}`" + `, 3);
		pm.environment.get('base');
	`)
	if !slices.Equal(sets, []string{"post_id", "token", "seen"}) {
		t.Errorf("sets %q", sets)
	}
	if !slices.Equal(local, []string{"once"}) || !slices.Equal(reads, []string{"base"}) {
		t.Errorf("local %q, reads %q", local, reads)
	}
}

func TestCheckFollowsTheOrder(t *testing.T) {
	create := Item{Name: "Create post", Request: engine.Request{URL: "{{base}}/posts"}, Tests: `wa.environment.set('post_id', wa.response.json().id)`}
	get := Item{Name: "Get post", Request: engine.Request{URL: "{{base}}/posts/{{post_id}}", Headers: []engine.Header{{Key: "X-Key", Value: "{{ key }}"}}}}
	signed := Item{Name: "Signed", Request: engine.Request{URL: "{{base}}/{{sig}}"}, Pre: `wa.variables.set('sig', 'x')`}
	defined := map[string]bool{"base": true}

	review := Check([]Item{create, get, signed}, defined)
	if !slices.Equal(review.Uses[0].Sets, []string{"post_id"}) || !slices.Equal(review.Uses[1].Reads, []string{"base", "post_id", "key"}) {
		t.Errorf("uses %+v", review.Uses)
	}
	want := []Finding{
		{OK: true, Text: "Create post sets post_id before Get post reads it"},
		{Text: "No value for key: the environment does not define it, and no script sets it first"},
	}
	if !slices.Equal(review.Findings, want) {
		t.Errorf("findings %+v", review.Findings)
	}

	review = Check([]Item{get, create}, map[string]bool{"base": true, "key": true})
	want = []Finding{
		{Text: "Get post reads post_id before Create post sets it"},
		{OK: true, Text: "Every other variable used has a value (base, key)"},
	}
	if !slices.Equal(review.Findings, want) {
		t.Errorf("reversed %+v", review.Findings)
	}
}
