import {closeBrackets, closeBracketsKeymap} from "@codemirror/autocomplete";
import {defaultKeymap, history, historyKeymap, indentWithTab} from "@codemirror/commands";
import {json} from "@codemirror/lang-json";
import {bracketMatching, HighlightStyle, indentOnInput, indentUnit, syntaxHighlighting} from "@codemirror/language";
import {linter} from "@codemirror/lint";
import {Compartment, EditorState} from "@codemirror/state";
import {drawSelection, EditorView, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers, placeholder} from "@codemirror/view";
import {tags} from "@lezer/highlight";
import {createEffect, onSettled} from "solid-js";

export type CodeLanguage = 'json' | 'text';
/** Finds what is wrong with the text, if anything, to underline it. */
export type CodeCheck = (text: string) => {at: number; message: string} | undefined;

// Colours are the tokens, so the editor follows the theme by itself.
const look = EditorView.theme({
    '&': {height: '100%', backgroundColor: 'var(--surface)', border: '1px solid var(--border-strong)', borderRadius: 'var(--radius-md)'},
    '&.cm-focused': {
        outline: '1px solid color-mix(in srgb, var(--accent) 45%, var(--border-strong))',
        outlineOffset: '-1px',
        boxShadow: '0 0 0 2px color-mix(in srgb, var(--accent-wash) 55%, transparent)',
    },
    '.cm-scroller': {fontFamily: 'inherit', lineHeight: 'inherit'},
    '.cm-content': {padding: '8px 0', caretColor: 'var(--text)'},
    '.cm-cursor': {borderLeftColor: 'var(--text)'},
    '.cm-gutters': {backgroundColor: 'transparent', color: 'var(--text-faint)', border: 'none'},
    '.cm-activeLine': {backgroundColor: 'color-mix(in srgb, var(--selected) 50%, transparent)'},
    '.cm-activeLineGutter': {backgroundColor: 'transparent', color: 'var(--text-muted)'},
    '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground': {backgroundColor: 'color-mix(in srgb, var(--accent) 30%, transparent)'},
    '&.cm-focused .cm-matchingBracket': {backgroundColor: 'var(--accent-wash)', outline: '1px solid var(--accent)'},
    '.cm-placeholder': {color: 'var(--text-faint)'},
    '.cm-tooltip': {backgroundColor: 'var(--raised)', color: 'var(--text)', border: '1px solid var(--border-strong)', borderRadius: 'var(--radius-sm)'},
});

const colours = HighlightStyle.define([
    {tag: tags.propertyName, color: 'var(--info)'},
    {tag: tags.string, color: 'var(--success)'},
    {tag: tags.number, color: 'var(--warning)'},
    {tag: [tags.bool, tags.null], color: 'var(--method-patch)'},
]);

const forLanguage = (language: CodeLanguage, check?: CodeCheck) => [
    language === 'json' ? json() : [],
    check ? linter((view) => {
        const problem = check(view.state.doc.toString());
        if (!problem) return [];
        const from = Math.max(0, Math.min(problem.at, view.state.doc.length - 1));
        return [{from, to: Math.min(from + 1, view.state.doc.length), severity: 'error', message: problem.message}];
    }) : [],
];

/**
 * A code editor. Each `docKey` keeps its own text, cursor and undo history.
 * Tab indents; Escape then Tab moves on to the next control.
 */
export function CodeEditor(props: {
    label: string;
    docKey: number;
    value: string;
    language: CodeLanguage;
    check?: CodeCheck;
    placeholder?: string;
    onChange: (value: string) => void;
    class?: string;
}) {
    let host!: HTMLDivElement;
    let view: EditorView | undefined;
    let shown: {key: number; language: CodeLanguage} | undefined;
    const states = new Map<number, EditorState>();
    const mode = new Compartment();

    const create = (doc: string, label: string, hint: string) => EditorState.create({
        doc,
        extensions: [
            lineNumbers(),
            highlightActiveLine(),
            highlightActiveLineGutter(),
            history(),
            drawSelection(),
            indentUnit.of('  '),
            indentOnInput(),
            bracketMatching(),
            closeBrackets(),
            keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, indentWithTab]),
            syntaxHighlighting(colours),
            look,
            placeholder(hint),
            EditorView.contentAttributes.of({'aria-label': label}),
            EditorView.updateListener.of((update) => {
                if (update.docChanged) props.onChange(update.state.doc.toString());
            }),
            mode.of([]),
        ],
    });

    createEffect(
        () => ({key: props.docKey, value: props.value, language: props.language, check: props.check, label: props.label, hint: props.placeholder ?? ''}),
        (next) => {
            const fresh = () => create(next.value, next.label, next.hint);
            view ??= new EditorView({parent: host, state: fresh()});
            if (shown?.key !== next.key) {
                if (shown) {
                    states.set(shown.key, view.state);
                    view.setState(states.get(next.key) ?? fresh());
                }
            }
            if (shown?.key !== next.key || shown.language !== next.language) {
                view.dispatch({effects: mode.reconfigure(forLanguage(next.language, next.check))});
                shown = {key: next.key, language: next.language};
            }
            // Changed from outside, for example by Format: an edit that can be undone.
            if (view.state.doc.toString() !== next.value) {
                view.dispatch({changes: {from: 0, to: view.state.doc.length, insert: next.value}});
            }
        },
    );

    onSettled(() => () => view?.destroy());

    return <div ref={host} class={['min-h-0 type-code', props.class]}/>;
}
