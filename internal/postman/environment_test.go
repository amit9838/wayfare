package postman

import (
	"reflect"
	"testing"

	"wayfare/internal/environment"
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
