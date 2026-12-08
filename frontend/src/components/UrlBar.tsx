import {For, onSettled, Show} from "solid-js";
import {Button, MethodDropdown} from "../design-system";
import {variableNames} from "../environments";
import {shortcut} from "../lib/platform";
import {urlParts, type UrlPart} from "../lib/url";
import {active, cancel, pasteCurl, send, setMethod, setUrl} from "../store";

const partClass: Record<UrlPart['kind'], string> = {
    plain: '',
    variable: 'rounded-[1px] bg-accent-wash text-accent shadow-[0_0_0_3px_var(--accent-wash)]',
    value: 'text-warning',
};

// A variable with no value: underlined as a mistake is, so not told by colour alone.
const unknownVariable = 'rounded-[1px] bg-danger/15 text-danger underline decoration-wavy underline-offset-4';

// The input and the highlighted copy under it must use identical text metrics.
const text = 'px-3 type-code [font-variant-ligatures:none]';

export function UrlBar() {
    let input!: HTMLInputElement;
    let highlight!: HTMLDivElement;
    const follow = () => { highlight.scrollLeft = input.scrollLeft; };
    const isUnknown = (part: UrlPart) => part.kind === 'variable' && !variableNames().has(part.text.slice(2, -2).trim());
    const unknown = () => urlParts(active().url).filter(isUnknown).map((part) => part.text);

    onSettled(() => {
        document.addEventListener('selectionchange', follow);
        return () => document.removeEventListener('selectionchange', follow);
    });

    return (
        <div class="flex flex-none flex-wrap gap-2 border-b border-border bg-pane px-3 pt-1.5 pb-3">
            {/* method and URL read as one field */}
            <div class="focus-field-group flex h-9 min-w-0 flex-1 rounded-md border border-border-strong bg-field">
                <MethodDropdown joined value={active().method} onChange={setMethod} class="min-w-[100px] flex-none"/>
                <div class="relative min-w-0 flex-1">
                    <div ref={highlight} class={['pointer-events-none absolute inset-0 overflow-hidden leading-[34px]! whitespace-pre', text]} aria-hidden="true">
                        <For each={urlParts(active().url)} keyed={false}>{(part) => <span class={isUnknown(part()) ? unknownVariable : partClass[part().kind]}>{part().text}</span>}</For>
                    </div>
                    <input
                        ref={input}
                        class={['relative h-full w-full bg-transparent text-transparent caret-foreground outline-none placeholder:text-faint', text]}
                        placeholder="URL or cURL"
                        aria-label="URL"
                        title={unknown().length ? `No value for ${unknown().join(', ')}` : undefined}
                        autocomplete="off"
                        spellcheck="false"
                        value={active().url}
                        onInput={(e) => setUrl(e.currentTarget.value)}
                        data-takes-curl=""
                        // read from the clipboard, which still has the line breaks the field would drop
                        onPaste={(e) => { if (pasteCurl(e.clipboardData?.getData('text') ?? '')) e.preventDefault(); }}
                        onScroll={follow}
                        // Enter only ever sends; it never cancels.
                        onKeyDown={(e) => { if (e.key === 'Enter' && !e.isComposing) send(); }}
                    />
                </div>
            </div>
            {/* one button, so that it keeps the focus when its job changes */}
            <Button
                variant={active().sending ? 'secondary' : 'primary'}
                class="min-w-[92px]"
                title={active().sending ? undefined : shortcut('Enter')}
                aria-keyshortcuts="Meta+Enter Control+Enter"
                onClick={() => (active().sending ? cancel(active().id) : send())}
            >
                <Show when={!active().sending} fallback="Cancel">
                    <svg class="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4Z"/>
                    </svg>
                    Send
                </Show>
            </Button>
            <Show when={active().saveError}>
                <p class="w-full type-small break-words text-danger select-text" role="alert">{active().saveError}</p>
            </Show>
        </div>
    );
}
