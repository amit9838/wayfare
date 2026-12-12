import {closeBrackets, closeBracketsKeymap} from "@codemirror/autocomplete";
import {defaultKeymap, history, historyKeymap, indentWithTab} from "@codemirror/commands";
import {javascript} from "@codemirror/lang-javascript";
import {json} from "@codemirror/lang-json";
import {
    bracketMatching, ensureSyntaxTree, foldable, foldEffect, foldGutter, foldKeymap, HighlightStyle, indentOnInput, indentRange, indentUnit, syntaxHighlighting, unfoldAll,
} from "@codemirror/language";
import {linter} from "@codemirror/lint";
import {Compartment, EditorState, type StateEffect} from "@codemirror/state";
import {drawSelection, EditorView, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers, placeholder} from "@codemirror/view";
import {tags} from "@lezer/highlight";
import {createEffect, onSettled} from "solid-js";
import {markup} from "./markupLanguage";

export type CodeLanguage = 'json' | 'javascript' | 'markup' | 'text';
/** Finds what is wrong with the text, if anything, to underline it. */
type CodeCheck = (text: string) => {at: number; message: string} | undefined;

/** What can be asked of an editor from outside. */
export type CodeControls = {
    /** Fold what is inside the outermost object or array, to show its shape. */
    collapse: () => void;
    expand: () => void;
    /** Indent every line by the rules of the language; it does not move text between lines. */
    format: () => void;
};

const PARSE_LIMIT = 1000; // ms spent reading a long text before folding it

function collapse(view: EditorView) {
    ensureSyntaxTree(view.state, view.state.doc.length, PARSE_LIMIT);
    view.dispatch({}); // takes up what was just read
    const {doc} = view.state;
    const effects: StateEffect<unknown>[] = [];
    // from the second line: folding the first would hide everything
    for (let number = 2; number <= doc.lines; number++) {
        const line = doc.line(number);
        const range = foldable(view.state, line.from, line.to);
        if (!range) continue;
        effects.push(foldEffect.of(range));
        number = doc.lineAt(range.to).number;
    }
    view.dispatch({effects});
}

// Colours are the tokens, so the editor follows the theme by itself.
const look = EditorView.theme({
    '&': {height: '100%', backgroundColor: 'var(--field)', border: '1px solid color-mix(in srgb, var(--border-strong) 50%, transparent)', borderRadius: 'var(--radius-md)'},
    '&.cm-focused': {
        outline: '1px solid color-mix(in srgb, var(--accent) 45%, var(--border-strong))',
        outlineOffset: '-1px',
        boxShadow: '0 0 0 2px color-mix(in srgb, var(--accent-wash) 55%, transparent)',
    },
    '.cm-scroller': {fontFamily: 'inherit', lineHeight: 'inherit'},
    // the app's chrome cannot be selected; the editor's text must be
    '.cm-content': {padding: '8px 0', caretColor: 'var(--text)', userSelect: 'text', WebkitUserSelect: 'text'},
    '.cm-foldGutter .cm-gutterElement': {cursor: 'pointer', padding: '0 2px'},
    '.cm-foldPlaceholder': {backgroundColor: 'var(--selected)', color: 'var(--text-muted)', border: 'none', padding: '0 6px'},
    '.cm-cursor': {borderLeftColor: 'var(--text)'},
    '.cm-gutters': {backgroundColor: 'transparent', color: 'var(--text-faint)', border: 'none'},
    '.cm-activeLine': {backgroundColor: 'color-mix(in srgb, var(--selected) 50%, transparent)'},
    '.cm-activeLineGutter': {backgroundColor: 'transparent', color: 'var(--text-muted)'},
    '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground': {backgroundColor: 'color-mix(in srgb, var(--accent) 30%, transparent)'},
    '&.cm-focused .cm-matchingBracket': {backgroundColor: 'var(--accent-wash)', outline: '1px solid var(--accent)'},
    '.cm-placeholder': {color: 'var(--text-faint)'},
    '.cm-tooltip': {backgroundColor: 'var(--raised)', color: 'var(--text)', border: '1px solid var(--border-strong)', borderRadius: 'var(--radius-sm)'},
});

// For an editor with attached tabs: focus shows as the border at full strength, which the
// selected tab's border matches, in place of an accent outline that would leave the tab out.
const quiet = EditorView.theme({
    '&.cm-focused': {outline: 'none', boxShadow: 'none', borderColor: 'var(--border-strong)'},
});

// For text that is only read: it fills its pane, with no box of its own.
const bare = EditorView.theme({
    '&': {backgroundColor: 'transparent', border: 'none', borderRadius: '0'},
    // It still takes the focus, for selecting and copying, but shows no sign of it.
    '&.cm-focused': {outline: 'none', boxShadow: 'none'},
    '.cm-cursorLayer': {display: 'none'},
    // softer than text being written: there may be a whole screen of it
    '.cm-content': {color: 'var(--text-muted)'},
});

const colours = HighlightStyle.define([
    {tag: tags.propertyName, color: 'var(--info)'},
    {tag: tags.string, color: 'var(--success)'},
    {tag: tags.number, color: 'var(--warning)'},
    {tag: [tags.bool, tags.null, tags.keyword], color: 'var(--method-patch)'},
    // markup
    {tag: tags.tagName, color: 'var(--info)'},
    {tag: tags.attributeName, color: 'var(--warning)'},
    {tag: [tags.comment, tags.meta], color: 'var(--text-faint)'},
]);

const forLanguage = (language: CodeLanguage, check?: CodeCheck) => [
    language === 'json' ? json() : language === 'javascript' ? javascript() : language === 'markup' ? markup : [],
    check ? linter((view) => {
        const problem = check(view.state.doc.toString());
        if (!problem) return [];
        const from = Math.max(0, Math.min(problem.at, view.state.doc.length - 1));
        return [{from, to: Math.min(from + 1, view.state.doc.length), severity: 'error', message: problem.message}];
    }) : [],
];

/**
 * A code editor. Each `docKey` keeps its own text, cursor, folds and undo
 * history. Tab indents; Escape then Tab moves on to the next control.
 * With `readOnly` it shows text: long lines wrap and Tab moves on at once.
 * `wrap` does the same for long lines in one that is edited.
 */
export function CodeEditor(props: {
    label: string;
    docKey: number;
    value: string;
    language: CodeLanguage;
    check?: CodeCheck;
    placeholder?: string;
    onChange?: (value: string) => void;
    /** Fixed for the life of the editor. */
    readOnly?: boolean;
    /** Wraps long lines, so that only the vertical scroll is left. Fixed for the life of the editor; a read-only editor always wraps. */
    wrap?: boolean;
    controls?: (controls: CodeControls) => void;
    /** Shows the focus as its border at full strength, not the accent outline: for the editor under attached `Tabs`. Fixed for the life of the editor. */
    quietFocus?: boolean;
    class?: string;
}) {
    let host!: HTMLDivElement;
    let view: EditorView | undefined;
    let shown: {key: number; language: CodeLanguage} | undefined;
    const states = new Map<number, EditorState>();
    const mode = new Compartment();

    const create = (doc: string, label: string, hint: string, readOnly: boolean) => EditorState.create({
        doc,
        extensions: [
            lineNumbers(),
            foldGutter(),
            drawSelection(),
            readOnly
                ? [EditorState.readOnly.of(true), EditorView.lineWrapping, keymap.of([...defaultKeymap, ...foldKeymap]), bare]
                : [
                    highlightActiveLine(),
                    highlightActiveLineGutter(),
                    history(),
                    indentUnit.of('  '),
                    indentOnInput(),
                    bracketMatching(),
                    closeBrackets(),
                    props.wrap ? EditorView.lineWrapping : [],
                    // listed before `look`, so that its focus rule wins
                    props.quietFocus ? quiet : [],
                    keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, ...foldKeymap, indentWithTab]),
                ],
            syntaxHighlighting(colours),
            look,
            placeholder(hint),
            EditorView.contentAttributes.of({'aria-label': label}),
            EditorView.updateListener.of((update) => {
                if (update.docChanged) props.onChange?.(update.state.doc.toString());
            }),
            mode.of([]),
        ],
    });

    createEffect(
        () => ({key: props.docKey, value: props.value, language: props.language, check: props.check, label: props.label, hint: props.placeholder ?? '', readOnly: props.readOnly ?? false}),
        (next) => {
            const fresh = () => create(next.value, next.label, next.hint, next.readOnly);
            view ??= new EditorView({parent: host, state: fresh()});
            // Text that is only read starts again when it changes: nothing in it is worth keeping.
            const replaced = shown?.key !== next.key || (next.readOnly && view.state.doc.toString() !== next.value);
            if (replaced && shown) {
                if (!next.readOnly) states.set(shown.key, view.state);
                view.setState((!next.readOnly && states.get(next.key)) || fresh());
                if (next.readOnly) view.scrollDOM.scrollTop = 0;
            }
            if (replaced || shown?.language !== next.language) {
                view.dispatch({effects: mode.reconfigure(forLanguage(next.language, next.check))});
                shown = {key: next.key, language: next.language};
            }
            // Changed from outside, for example by Format: an edit that can be undone.
            if (!next.readOnly && view.state.doc.toString() !== next.value) {
                view.dispatch({changes: {from: 0, to: view.state.doc.length, insert: next.value}});
            }
        },
    );

    onSettled(() => {
        props.controls?.({
            collapse: () => view && collapse(view),
            expand: () => view && unfoldAll(view),
            format: () => view?.dispatch({changes: indentRange(view.state, 0, view.state.doc.length)}),
        });
        return () => view?.destroy();
    });

    return <div ref={host} class={['min-h-0 type-code', props.class]}/>;
}
