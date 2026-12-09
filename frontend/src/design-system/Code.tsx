import {javascript} from "@codemirror/lang-javascript";
import {highlightCode, tagHighlighter, tags} from "@lezer/highlight";
import {createMemo, For} from "solid-js";

// The colours of CodeEditor, as classes: written out in full for Tailwind.
const colours = tagHighlighter([
    {tag: tags.propertyName, class: 'text-info'},
    {tag: tags.string, class: 'text-success'},
    {tag: tags.number, class: 'text-warning'},
    {tag: [tags.bool, tags.null, tags.keyword], class: 'text-method-patch'},
    {tag: tags.comment, class: 'text-faint'},
]);

const parser = javascript().language.parser;

type Piece = {text: string; colour: string};

function pieces(code: string): Piece[] {
    const found: Piece[] = [];
    highlightCode(code, parser.parse(code), colours, (text, colour) => found.push({text, colour}), () => found.push({text: '\n', colour: ''}));
    return found;
}

/**
 * JavaScript that is only read, such as an example in a guide: coloured like
 * the script editor, and selectable. Inline in a line of text, or with `block`
 * in a box of its own. It is drawn as text nodes, never as HTML.
 */
export function Code(props: {code: string; block?: boolean}) {
    const parts = createMemo(() => pieces(props.code));
    const content = (
        <For each={parts()} keyed={false}>
            {(part) => <span class={part().colour}>{part().text}</span>}
        </For>
    );
    return props.block
        ? <pre class="type-code overflow-x-auto rounded-md border border-border bg-field p-3 text-foreground select-text">{content}</pre>
        : <code class="type-code text-foreground select-text">{content}</code>;
}
