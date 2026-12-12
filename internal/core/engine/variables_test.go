package engine

import "testing"

func TestFillsVariables(t *testing.T) {
	values := map[string]string{"host": "api.test", "key": "abc", "empty": "", "loop": "{{loop}}"}
	before := Request{
		URL:     "https://{{host}}/{{ key }}?q={{missing}}",
		Token:   "{{key}}",
		Body:    `{"a":"{{key}}{{empty}}","b":"{{loop}}","c":"{{kept}}"}`,
		Headers: []Header{{"X-{{key}}", "{{key}}"}},
		Fields:  []Field{{Key: "{{key}}", Value: "{{key}}"}, {Key: "f", Value: "/tmp/{{key}}", IsFile: true}},
	}
	got := Fill(before, values)

	if got.URL != "https://api.test/abc?q={{missing}}" || got.Token != "abc" ||
		got.Body != `{"a":"abc","b":"{{loop}}","c":"{{kept}}"}` ||
		got.Headers[0] != (Header{"X-abc", "abc"}) || got.Fields[0].Value != "abc" || got.Fields[1].Value != "/tmp/{{key}}" {
		t.Errorf("got %+v", got)
	}
	if before.Headers[0].Value != "{{key}}" || before.Fields[0].Value != "{{key}}" {
		t.Error("the request given was changed")
	}
}
