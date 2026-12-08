import {onSettled} from "solid-js";
import {Button, Dropdown, Logo} from "../design-system";
import {activeEnvironment, environments} from "../environments";
import {isMac, shortcut} from "../lib/platform";
import {changeSettings} from "../settings";

const NO_ENVIRONMENT = 'No environment';

export function TopBar(props: {query: string; onQuery: (query: string) => void; onSettings: () => void}) {
    let search!: HTMLInputElement;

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
            <Logo/>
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
            {/* by name, which no two share */}
            <Dropdown
                label="Environment"
                size="sm"
                class="w-[160px] flex-none"
                value={activeEnvironment()?.name ?? NO_ENVIRONMENT}
                options={[NO_ENVIRONMENT, ...environments().map((e) => e.name)].map((value) => ({value}))}
                onChange={(name) => changeSettings({environment: environments().find((e) => e.name === name)?.id ?? ''})}
            />
            <Button variant="ghost" size="icon" aria-label="Settings" title={`Settings (${shortcut(',')})`} onClick={() => props.onSettings()}>
                <svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/>
                    <circle cx="12" cy="12" r="3"/>
                </svg>
            </Button>
        </header>
    );
}
