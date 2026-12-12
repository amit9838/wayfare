package postman

import (
	"reflect"
	"strings"
	"testing"

	"wayfare/internal/store/environment"
)

func TestEnvironmentRoundTrip(t *testing.T) {
	want := environment.Environment{Name: "Local", Variables: []environment.Variable{
		{Key: "base", Value: "http://localhost"},
		{Key: "old", Value: "x", Off: true},
	}}
	data, err := EncodeEnvironment(want)
	if err != nil {
		t.Fatal(err)
	}
	got, err := DecodeEnvironment(data)
	if err != nil || !reflect.DeepEqual(got, want) {
		t.Errorf("got %+v, %v", got, err)
	}
}

func TestDecodeEnvironment(t *testing.T) {
	got, err := DecodeEnvironment([]byte(`{"name":" A ","values":[{"key":"port","value":8080},{"key":"none","value":null}]}`))
	want := environment.Environment{Name: "A", Variables: []environment.Variable{{Key: "port", Value: "8080"}, {Key: "none"}}}
	if err != nil || !reflect.DeepEqual(got, want) {
		t.Errorf("got %+v, %v", got, err)
	}
	for _, other := range []string{`nonsense`, `{}`, `{"info":{},"item":[]}`, `[1]`} {
		if _, err := DecodeEnvironment([]byte(other)); err == nil {
			t.Errorf("%s was taken for an environment", other)
		}
	}
}

func TestSecretsLeaveNoValueInAnExport(t *testing.T) {
	e := environment.Environment{Name: "Prod", Variables: []environment.Variable{
		{Key: "host", Value: "example.com"},
		{Key: "token", Value: "hunter2", Secret: true},
	}}
	data, err := EncodeEnvironment(e)
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(data), "hunter2") {
		t.Errorf("a secret was exported: %s", data)
	}
	back, err := DecodeEnvironment(data)
	if err != nil {
		t.Fatal(err)
	}
	if back.Variables[0].Secret || !back.Variables[1].Secret || back.Variables[0].Value != "example.com" {
		t.Errorf("read back %+v", back.Variables)
	}
}
