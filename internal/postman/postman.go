// Package postman reads and writes collections in Postman's Collection v2.1
// format. It knows nothing about the app.
package postman

import (
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"strings"

	"wayfare/internal/storage"
)

const schema = "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"

// The values of "mode", "type" and "language" that are used here.
const (
	modeRaw        = "raw"
	modeURLEncoded = "urlencoded"
	modeFormData   = "formdata"
	modeFile       = "file"

	listenBefore = "prerequest"
	listenAfter  = "test"

	authBearer = "bearer"
	authNone   = "noauth"

	typeText = "text"
	typeFile = "file"

	languageJSON = "json"
)

type collection struct {
	Info     info              `json:"info"`
	Item     []item            `json:"item"`
	Auth     *auth             `json:"auth,omitempty"`
	Event    []json.RawMessage `json:"event,omitempty"`
	Variable []json.RawMessage `json:"variable,omitempty"`
}

type info struct {
	Name   string `json:"name"`
	Schema string `json:"schema"`
}

// item is a request, or else a folder of items.
type item struct {
	Name    string   `json:"name"`
	Item    *[]item  `json:"item,omitempty"`
	Request *request `json:"request,omitempty"`
	Auth    *auth    `json:"auth,omitempty"`
	Event   []event  `json:"event,omitempty"`
}

// event is a script, and when it runs: "prerequest" or "test".
type event struct {
	Listen string `json:"listen"`
	Script script `json:"script"`
}

type script struct {
	Type string `json:"type,omitempty"`
	Exec lines  `json:"exec"`
}

// lines are the lines of a script. Some tools write one string instead.
type lines []string

func (l *lines) UnmarshalJSON(data []byte) error {
	var only string
	if json.Unmarshal(data, &only) == nil {
		*l = strings.Split(only, "\n")
		return nil
	}
	var many []string
	if err := json.Unmarshal(data, &many); err != nil {
		*l = nil // a script written some other way is no script
		return nil
	}
	*l = many
	return nil
}

type request struct {
	Method string  `json:"method"`
	Header headers `json:"header"`
	URL    address `json:"url"`
	Body   *body   `json:"body,omitempty"`
	Auth   *auth   `json:"auth,omitempty"`
}

// UnmarshalJSON also takes the short form, which is the URL alone.
func (r *request) UnmarshalJSON(data []byte) error {
	var only string
	if json.Unmarshal(data, &only) == nil {
		*r = request{URL: address{Raw: only}}
		return nil
	}
	type full request
	return json.Unmarshal(data, (*full)(r))
}

type headers []pair

// UnmarshalJSON drops the old form, all headers in one string.
func (h *headers) UnmarshalJSON(data []byte) error {
	var old string
	if json.Unmarshal(data, &old) == nil {
		for _, line := range strings.Split(old, "\n") {
			if key, value, found := strings.Cut(line, ":"); found {
				*h = append(*h, pair{Key: strings.TrimSpace(key), Value: text(strings.TrimSpace(value))})
			}
		}
		return nil
	}
	return json.Unmarshal(data, (*[]pair)(h))
}

type address struct {
	Raw      string            `json:"raw"`
	Protocol string            `json:"protocol,omitempty"`
	Host     parts             `json:"host,omitempty"`
	Port     string            `json:"port,omitempty"`
	Path     parts             `json:"path,omitempty"`
	Query    []pair            `json:"query,omitempty"`
	Hash     string            `json:"hash,omitempty"`
	Variable []json.RawMessage `json:"variable,omitempty"`
}

// UnmarshalJSON also takes a URL given as a string.
func (a *address) UnmarshalJSON(data []byte) error {
	var only string
	if json.Unmarshal(data, &only) == nil {
		*a = address{Raw: only}
		return nil
	}
	type full address
	return json.Unmarshal(data, (*full)(a))
}

// parts is a host or a path, split up or whole.
type parts []string

func (p *parts) UnmarshalJSON(data []byte) error {
	var only string
	if json.Unmarshal(data, &only) == nil {
		*p = parts{only}
		return nil
	}
	return json.Unmarshal(data, (*[]string)(p))
}

// text is a string that other tools may have written as something else.
type text string

func (t *text) UnmarshalJSON(data []byte) error {
	var s string
	if json.Unmarshal(data, &s) == nil {
		*t = text(s)
		return nil
	}
	// a description with a type of its own
	var described struct {
		Content string `json:"content"`
	}
	if json.Unmarshal(data, &described) == nil {
		*t = text(described.Content)
		return nil
	}
	*t = text(data) // a number or true
	return nil
}

type pair struct {
	Key         string `json:"key"`
	Value       text   `json:"value"`
	Description text   `json:"description,omitempty"`
	Disabled    bool   `json:"disabled,omitempty"`
	Type        string `json:"type,omitempty"`
}

type body struct {
	Mode       string    `json:"mode"`
	Raw        string    `json:"raw,omitempty"`
	URLEncoded []pair    `json:"urlencoded,omitempty"`
	FormData   []pair    `json:"formdata,omitempty"`
	File       *filePart `json:"file,omitempty"`
	Options    *options  `json:"options,omitempty"`
}

// MarshalJSON writes a form's file fields as Postman does, with src for value.
func (b body) MarshalJSON() ([]byte, error) {
	type field struct {
		Key         string `json:"key"`
		Value       text   `json:"value,omitempty"`
		Src         text   `json:"src,omitempty"`
		Description text   `json:"description,omitempty"`
		Disabled    bool   `json:"disabled,omitempty"`
		Type        string `json:"type"`
	}
	type full body
	out := struct {
		full
		FormData []field `json:"formdata,omitempty"`
	}{full: full(b)}
	for _, p := range b.FormData {
		f := field{Key: p.Key, Value: p.Value, Description: p.Description, Disabled: p.Disabled, Type: p.Type}
		if p.Type == typeFile {
			f.Value, f.Src = "", p.Value
		}
		out.FormData = append(out.FormData, f)
	}
	return json.Marshal(out)
}

type filePart struct {
	Src text `json:"src"`
}

type options struct {
	Raw struct {
		Language string `json:"language"`
	} `json:"raw"`
}

type auth struct {
	Type   string          `json:"type"`
	Bearer json.RawMessage `json:"bearer,omitempty"`
}

var languages = map[storage.RawFormat]string{
	storage.RawText:       "text",
	storage.RawXML:        "xml",
	storage.RawHTML:       "html",
	storage.RawJavaScript: "javascript",
}

// Encode writes a collection. Tokens are not in a Tree, so none is written.
func Encode(tree storage.Tree) ([]byte, error) {
	out := collection{Info: info{tree.Name, schema}, Item: []item{}}
	for _, folder := range tree.Folders {
		inside := []item{}
		for _, r := range folder.Requests {
			inside = append(inside, fromRequest(r))
		}
		out.Item = append(out.Item, item{Name: folder.Name, Item: &inside})
	}
	for _, r := range tree.Requests {
		out.Item = append(out.Item, fromRequest(r))
	}
	data, err := json.MarshalIndent(out, "", "\t")
	if err != nil {
		return nil, fmt.Errorf("encode collection: %w", err)
	}
	return append(data, '\n'), nil
}

// events are a request's scripts, as Postman holds them.
func events(r storage.Request) []event {
	var found []event
	for _, one := range []struct{ listen, source string }{{listenBefore, r.Pre}, {listenAfter, r.Tests}} {
		if strings.TrimSpace(one.source) != "" {
			found = append(found, event{Listen: one.listen, Script: script{Type: "text/javascript", Exec: strings.Split(one.source, "\n")}})
		}
	}
	return found
}

func fromRequest(r storage.Request) item {
	out := request{Method: r.Method, Header: headers{}, URL: toAddress(r.URL, r.Params), Auth: &auth{Type: authNone}}
	for _, row := range r.Headers {
		out.Header = append(out.Header, fromRow(row))
	}
	if r.Auth == storage.AuthBearer {
		// the token is the user's own, so only the kind of sign-in goes along
		out.Auth = &auth{Type: authBearer, Bearer: json.RawMessage(`[{"key":"token","value":"","type":"string"}]`)}
	}
	switch r.Body.Type {
	case storage.BodyJSON, storage.BodyRaw:
		out.Body = &body{Mode: modeRaw, Raw: r.Body.Text, Options: &options{}}
		out.Body.Options.Raw.Language = languageJSON
		if r.Body.Type == storage.BodyRaw {
			out.Body.Options.Raw.Language = languages[r.Body.Format]
		}
	case storage.BodyURLEncoded:
		out.Body = &body{Mode: modeURLEncoded}
		for _, row := range r.Body.Form {
			out.Body.URLEncoded = append(out.Body.URLEncoded, fromRow(row))
		}
	case storage.BodyMultipart:
		out.Body = &body{Mode: modeFormData}
		for _, row := range r.Body.Multipart {
			p := fromRow(row)
			p.Type = typeText
			if row.File {
				p.Type = typeFile
			}
			out.Body.FormData = append(out.Body.FormData, p)
		}
	case storage.BodyBinary:
		out.Body = &body{Mode: modeFile, File: &filePart{text(r.Body.File)}}
	}
	return item{Name: r.Name, Request: &out, Event: events(r)}
}

func fromRow(row storage.Row) pair {
	return pair{Key: row.Key, Value: text(row.Value), Description: text(row.Description), Disabled: row.Off}
}

// toAddress splits a URL by hand: net/url would encode its {{variables}}.
// params holds what the URL cannot: rows switched off and descriptions.
func toAddress(url string, params []storage.Row) address {
	a := address{Raw: url}
	rest, hash, _ := strings.Cut(url, "#")
	a.Hash = hash
	rest, query, _ := strings.Cut(rest, "?")
	if protocol, after, found := strings.Cut(rest, "://"); found {
		a.Protocol, rest = protocol, after
	}
	host, route, found := strings.Cut(rest, "/")
	if colon := strings.LastIndex(host, ":"); colon >= 0 && strings.Trim(host[colon+1:], "0123456789") == "" {
		host, a.Port = host[:colon], host[colon+1:]
	}
	if host != "" {
		a.Host = strings.Split(host, ".")
	}
	if found {
		a.Path = strings.Split(route, "/")
	}
	for _, part := range strings.Split(query, "&") {
		if part == "" {
			continue
		}
		key, value, _ := strings.Cut(part, "=")
		p := pair{Key: key, Value: text(value)}
		if i := slices.IndexFunc(params, func(row storage.Row) bool { return !row.Off && row.Key == key }); i >= 0 {
			p.Description = text(params[i].Description)
		}
		a.Query = append(a.Query, p)
	}
	for _, row := range params {
		if row.Off {
			a.Query = append(a.Query, fromRow(row))
		}
	}
	return a
}

// What an import may have to leave out.
const (
	lostScripts   = "Scripts of folders and of the whole collection were left out: Wayfare runs the scripts of a request."
	lostScriptUse = "Some scripts use pm.sendRequest or require(), which Wayfare cannot run."
	lostVariables = "Collection variables were left out. {{names}} stay in the requests."
	lostPathVars  = "Values of :path variables were left out."
	lostAuth      = "Sign-in other than a bearer token was left out."
	lostTokens    = "Tokens were not saved. Enter them on the Auth tab."
	lostFiles     = "Files to upload were not linked. Choose them again."
	flattened     = "Folders inside folders were put side by side."
	lostBodies    = "Bodies of a kind Wayfare does not have, such as GraphQL, were left out."
)

type reader struct {
	tree  storage.Tree
	notes []string
}

func (r *reader) note(what string) {
	if !slices.Contains(r.notes, what) {
		r.notes = append(r.notes, what)
	}
}

// Decode reads a collection and says what of it could not be kept. The file is
// not trusted: the paths of files to upload are dropped, so that one cannot make
// the app send a file the user never chose.
func Decode(data []byte) (storage.Tree, []string, error) {
	var in collection
	if err := json.Unmarshal(data, &in); err != nil {
		return storage.Tree{}, nil, fmt.Errorf("read collection: %w", err)
	}
	if !strings.Contains(in.Info.Schema, "/v2.") {
		return storage.Tree{}, nil, errors.New("not a Postman collection of version 2.0 or 2.1")
	}
	r := &reader{tree: storage.Tree{Name: in.Info.Name}, notes: []string{}}
	if len(in.Variable) > 0 {
		r.note(lostVariables)
	}
	if len(in.Event) > 0 {
		r.note(lostScripts)
	}
	r.items(in.Item, nil, in.Auth)
	return r.tree, r.notes, nil
}

// items adds what is in one folder, named by the folders that lead to it. A
// request with no sign-in of its own takes the one of the folder around it.
func (r *reader) items(items []item, names []string, inherited *auth) {
	index := -1 // of this folder in the tree, once something is put in it
	for _, it := range items {
		if it.Item != nil {
			if len(it.Event) > 0 {
				r.note(lostScripts)
			}
			own := inherited
			if it.Auth != nil {
				own = it.Auth
			}
			if len(names) > 0 {
				r.note(flattened)
			}
			deeper := append(slices.Clone(names), it.Name)
			if len(*it.Item) == 0 {
				r.tree.Folders = append(r.tree.Folders, storage.Folder{Name: strings.Join(deeper, " - ")})
			}
			r.items(*it.Item, deeper, own)
			continue
		}
		if it.Request == nil {
			continue
		}
		saved := r.request(it.Name, *it.Request, inherited)
		r.scripts(&saved, it.Event)
		if len(names) == 0 {
			r.tree.Requests = append(r.tree.Requests, saved)
			continue
		}
		if index < 0 {
			index = len(r.tree.Folders)
			r.tree.Folders = append(r.tree.Folders, storage.Folder{Name: strings.Join(names, " - ")})
		}
		r.tree.Folders[index].Requests = append(r.tree.Folders[index].Requests, saved)
	}
}

// scripts takes the scripts of a request. They are code to run, so they are the
// one thing taken from the file that does something: Wayfare runs them in a
// sandbox that can read the response and change variables, nothing else.
func (r *reader) scripts(into *storage.Request, events []event) {
	for _, e := range events {
		source := strings.Join(e.Script.Exec, "\n")
		if strings.TrimSpace(source) == "" {
			continue
		}
		if strings.Contains(source, "pm.sendRequest") || strings.Contains(source, "require(") {
			r.note(lostScriptUse)
		}
		switch e.Listen {
		case listenBefore:
			into.Pre = source
		case listenAfter:
			into.Tests = source
		}
	}
}

func (r *reader) request(name string, in request, inherited *auth) storage.Request {
	out := storage.Request{
		Name:   name,
		Method: strings.ToUpper(strings.TrimSpace(in.Method)),
		URL:    r.url(in.URL),
		Body:   storage.Body{Type: storage.BodyNone, Format: storage.RawText},
		Auth:   storage.AuthNone,
	}
	if out.Method == "" {
		out.Method = "GET"
	}
	for _, p := range in.URL.Query {
		if p.Disabled || p.Description != "" {
			out.Params = append(out.Params, toRow(p))
		}
	}
	for _, p := range in.Header {
		out.Headers = append(out.Headers, toRow(p))
	}

	sign := inherited
	if in.Auth != nil {
		sign = in.Auth
	}
	if sign != nil {
		switch sign.Type {
		case authBearer:
			out.Auth = storage.AuthBearer
			if hasToken(sign.Bearer) {
				r.note(lostTokens)
			}
		case authNone, "":
		default:
			r.note(lostAuth)
		}
	}

	if in.Body != nil {
		r.body(*in.Body, &out.Body)
	}
	return out
}

// url prefers the URL as written, and else puts it together.
func (r *reader) url(a address) string {
	if len(a.Variable) > 0 {
		r.note(lostPathVars)
	}
	if a.Raw != "" || len(a.Host) == 0 {
		return a.Raw
	}
	url := strings.Join(a.Host, ".")
	if a.Protocol != "" {
		url = a.Protocol + "://" + url
	}
	if a.Port != "" {
		url += ":" + a.Port
	}
	if len(a.Path) > 0 {
		url += "/" + strings.Join(a.Path, "/")
	}
	query := []string{}
	for _, p := range a.Query {
		if !p.Disabled {
			query = append(query, p.Key+"="+string(p.Value))
		}
	}
	if len(query) > 0 {
		url += "?" + strings.Join(query, "&")
	}
	return url
}

// hasToken says that a bearer sign-in carries a value: a list of pairs in 2.1,
// an object in 2.0.
func hasToken(data json.RawMessage) bool {
	var list []pair
	if json.Unmarshal(data, &list) == nil {
		return slices.ContainsFunc(list, func(p pair) bool { return p.Key == "token" && p.Value != "" })
	}
	var object struct {
		Token string `json:"token"`
	}
	return json.Unmarshal(data, &object) == nil && object.Token != ""
}

func (r *reader) body(in body, out *storage.Body) {
	switch in.Mode {
	case modeRaw:
		out.Text = in.Raw
		language := ""
		if in.Options != nil {
			language = in.Options.Raw.Language
		}
		switch {
		case language == languageJSON || (language == "" && json.Valid([]byte(in.Raw))):
			out.Type = storage.BodyJSON
		case in.Raw != "" || language != "":
			out.Type = storage.BodyRaw
			for format, name := range languages {
				if name == language {
					out.Format = format
				}
			}
		}
	case modeURLEncoded:
		out.Type = storage.BodyURLEncoded
		for _, p := range in.URLEncoded {
			out.Form = append(out.Form, toRow(p))
		}
	case modeFormData:
		out.Type = storage.BodyMultipart
		for _, p := range in.FormData {
			row := toRow(p)
			if p.Type == typeFile {
				row.File, row.Value = false, ""
				r.note(lostFiles)
			}
			out.Multipart = append(out.Multipart, row)
		}
	case modeFile:
		out.Type = storage.BodyBinary
		r.note(lostFiles)
	case "":
	default:
		r.note(lostBodies)
	}
}

func toRow(p pair) storage.Row {
	return storage.Row{Key: p.Key, Value: string(p.Value), Description: string(p.Description), Off: p.Disabled}
}
