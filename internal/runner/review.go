package runner

import (
	"fmt"
	"regexp"
	"slices"
	"strings"
)

// Uses is what one request does with variables that last beyond it.
type Uses struct {
	// Sets are those its scripts set in the environment, the collection or the
	// globals, which later requests can read.
	Sets []string `json:"sets"`
	// Reads are the {{names}} in the request and those its scripts get.
	Reads []string `json:"reads"`
}

// Finding is one line of the checks shown before a run.
type Finding struct {
	// OK is a check that passed; otherwise it is a warning.
	OK   bool   `json:"ok"`
	Text string `json:"text"`
}

// Review is what a plan does with variables, read from its requests and the
// text of its scripts.
type Review struct {
	// Uses has one entry for each item, in order.
	Uses     []Uses    `json:"uses"`
	Findings []Finding `json:"findings"`
}

var (
	// a call such as wa.environment.set('post_id', …); a name that is not a
	// plain string, such as a template with ${…}, is not seen
	scriptCall  = regexp.MustCompile("\\b(?:wa|pm)\\s*\\.\\s*(environment|collectionVariables|globals|variables)\\s*\\.\\s*(set|get)\\s*\\(\\s*(?:'([^'$\\\\]+)'|\"([^\"$\\\\]+)\"|`([^`$\\\\]+)`)")
	placeholder = regexp.MustCompile(`\{\{\s*([^{}]*?)\s*\}\}`)
)

// scriptUses lists the variables a script sets beyond its own send, those it
// sets for its own send only (wa.variables.set), and those it reads.
func scriptUses(text string) (sets, local, reads []string) {
	for _, m := range scriptCall.FindAllStringSubmatch(text, -1) {
		name := m[3] + m[4] + m[5]
		switch {
		case m[2] == "get":
			reads = add(reads, name)
		case m[1] == "variables":
			local = add(local, name)
		default:
			sets = add(sets, name)
		}
	}
	return sets, local, reads
}

// requestReads lists the {{names}} in every part of a request that is filled.
func requestReads(item Item) []string {
	r := item.Request
	texts := []string{r.URL, r.Token, r.Body}
	for _, h := range r.Headers {
		texts = append(texts, h.Key, h.Value)
	}
	for _, f := range r.Fields {
		texts = append(texts, f.Key)
		if !f.IsFile {
			texts = append(texts, f.Value)
		}
	}
	var names []string
	for _, text := range texts {
		for _, m := range placeholder.FindAllStringSubmatch(text, -1) {
			if m[1] != "" {
				names = add(names, m[1])
			}
		}
	}
	return names
}

func add(names []string, name string) []string {
	if slices.Contains(names, name) {
		return names
	}
	return append(names, name)
}

// Check reads the items, in the order they will be sent, for variables used
// before anything sets them. defined holds the names that have a value before
// the run starts: the environment's, the collection's and the globals'.
//
// It is a hint, not a proof: it reads the scripts' text, so a name built at run
// time is not seen, nor is a set that only happens on some branch.
func Check(items []Item, defined map[string]bool) Review {
	review := Review{Uses: make([]Uses, len(items))}
	// who sets each name: the first request to do so
	setter := map[string]int{}
	// the sets of a Before script come before its own request is sent
	pre := make([][]string, len(items))
	for i, item := range items {
		preSets, preLocal, preReads := scriptUses(item.Pre)
		testSets, _, testReads := scriptUses(item.Tests)
		pre[i] = append(preSets, preLocal...)
		uses := Uses{Reads: requestReads(item)}
		for _, name := range append(preSets, testSets...) {
			uses.Sets = add(uses.Sets, name)
			if _, ok := setter[name]; !ok {
				setter[name] = i
			}
		}
		for _, name := range append(preReads, testReads...) {
			uses.Reads = add(uses.Reads, name)
		}
		review.Uses[i] = uses
	}

	var used, missing []string
	said := map[string]bool{}
	for i, item := range items {
		for _, name := range review.Uses[i].Reads {
			by, set := setter[name]
			switch {
			case slices.Contains(pre[i], name):
				// set by its own Before script
			case set && by < i:
				if key := fmt.Sprint(by, name); !said[key] {
					said[key] = true
					review.Findings = append(review.Findings, Finding{OK: true, Text: fmt.Sprintf("%s sets %s before %s reads it", items[by].Name, name, item.Name)})
				}
			case defined[name]:
				used = add(used, name)
			case set && by > i:
				review.Findings = append(review.Findings, Finding{Text: fmt.Sprintf("%s reads %s before %s sets it", item.Name, name, items[by].Name)})
			case set:
				review.Findings = append(review.Findings, Finding{Text: fmt.Sprintf("%s reads %s in its request, but only sets it afterwards, in its tests", item.Name, name)})
			default:
				missing = add(missing, name)
			}
		}
	}
	if len(missing) > 0 {
		review.Findings = append(review.Findings, Finding{Text: fmt.Sprintf("No value for %s: the environment does not define it, and no script sets it first", strings.Join(missing, ", "))})
	} else if len(used) > 0 {
		review.Findings = append(review.Findings, Finding{OK: true, Text: fmt.Sprintf("Every other variable used has a value (%s)", strings.Join(used, ", "))})
	}
	return review
}
