import {createSignal, onSettled} from "solid-js";
import {Dropdown} from "../design-system";
import {isMac} from "../lib/platform";
import {workspace} from "../sample";

export function TopBar(props: {query: string; onQuery: (query: string) => void}) {
    let search!: HTMLInputElement;
    const [environment, setEnvironment] = createSignal('staging');

    onSettled(() => {
        const focusSearch = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                search.focus();
            }
        };
        document.addEventListener('keydown', focusSearch);
        return () => document.removeEventListener('keydown', focusSearch);
    });

    return (
        // On macOS the left padding clears the window buttons (hidden inset title bar).
        <header class={['flex h-11 flex-none items-center gap-3 border-b border-border bg-surface pr-4 whitespace-nowrap', isMac ? 'pl-[88px]' : 'pl-4']}>
            <span class="type-subtitle">Wayfare</span>
            <span class="text-faint" aria-hidden="true">/</span>
            <span>{workspace.name}</span>
            <label class="relative ml-auto flex-[0_1_246px]">
                <input
                    ref={search}
                    type="search"
                    class="focus-field h-7 w-full rounded-md border border-border-strong bg-ground pr-14 pl-3 placeholder:text-muted"
                    placeholder="Search or run a command"
                    aria-label="Search or run a command"
                    autocomplete="off"
                    value={props.query}
                    onInput={(e) => props.onQuery(e.currentTarget.value)}
                />
                <kbd class="pointer-events-none absolute top-[5px] right-3 rounded-sm border border-border-strong px-[5px] type-code-sm leading-4 text-muted">
                    {isMac ? '⌘ K' : 'Ctrl K'}
                </kbd>
            </label>
            <div class="flex items-center gap-2 text-muted">
                Environment
                <Dropdown
                    label="Environment"
                    size="sm"
                    class="min-w-[100px] text-foreground"
                    buttonClass="bg-ground"
                    value={environment()}
                    options={[{value: 'local'}, {value: 'staging'}, {value: 'production'}]}
                    onChange={setEnvironment}
                />
            </div>
        </header>
    );
}
