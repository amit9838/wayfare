import {Window} from "@wailsio/runtime";
import {Button, Dropdown, Logo} from "../design-system";
import {activeEnvironment, environments, ENVIRONMENTS_ICON} from "../environments";
import {isMac, shortcut} from "../lib/platform";
import {changeSettings} from "../settings";
import {CommandPalette} from "./CommandPalette";
import {WindowControls} from "./WindowControls";

const NO_ENVIRONMENT = 'No environment';

export function TopBar(props: {query: string; onQuery: (query: string) => void; onSettings: () => void}) {
    return (
        // This bar is the title bar: it drags the window, except by what says no-drag.
        // On macOS the left padding clears the window buttons (hidden inset title bar);
        // elsewhere the window has no frame, and the bar ends with its own.
        // 36px inside its 1px bottom border, so the 26px fields have 5px above and below.
        <header
            class={['flex h-[37px] flex-none items-center gap-3 border-b border-border bg-surface whitespace-nowrap [--wails-draggable:drag]', isMac ? 'pr-4 pl-[88px]' : 'pl-4']}
            onDblClick={(e) => {
                // on the bar itself; a Mac does this by its own rules
                if (!isMac && e.target === e.currentTarget) void Window.ToggleMaximise();
            }}
        >
            <Logo/>
            <CommandPalette query={props.query} onQuery={props.onQuery}/>
            {/* by name, which no two share */}
            <Dropdown
                label="Environment"
                size="xs"
                soft
                icon={ENVIRONMENTS_ICON}
                class="w-[144px] flex-none [--wails-draggable:no-drag]"
                value={activeEnvironment()?.name ?? NO_ENVIRONMENT}
                options={[NO_ENVIRONMENT, ...environments().map((e) => e.name)].map((value) => ({value}))}
                onChange={(name) => changeSettings({environment: environments().find((e) => e.name === name)?.id ?? ''})}
            />
            <Button variant="ghost" size="icon" class="[--wails-draggable:no-drag]" aria-label="Settings" title={`Settings (${shortcut(',')})`} onClick={() => props.onSettings()}>
                <svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/>
                    <circle cx="12" cy="12" r="3"/>
                </svg>
            </Button>
            {isMac ? null : <WindowControls/>}
        </header>
    );
}
