import {createSignal, onSettled} from "solid-js";
import {Button, Dropdown} from "../design-system";
import {isMac, shortcut} from "../lib/platform";
import {environments, initialEnvironment, workspace} from "../sample";

export function TopBar(props: {query: string; onQuery: (query: string) => void; onSettings: () => void}) {
    let search!: HTMLInputElement;
    const [environment, setEnvironment] = createSignal(initialEnvironment);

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
                    {shortcut('K')}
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
                    options={environments.map((value) => ({value}))}
                    onChange={setEnvironment}
                />
            </div>
            <Button variant="ghost" size="icon" aria-label="Settings" title={`Settings (${shortcut(',')})`} onClick={() => props.onSettings()}>
                <svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/>
                    <circle cx="12" cy="12" r="3"/>
                </svg>
            </Button>
        </header>
    );
}
