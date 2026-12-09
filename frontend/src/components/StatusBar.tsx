import {createSignal, Show} from "solid-js";
import {openContextMenu, SEPARATOR, StatusDot, type MenuItem} from "../design-system";
import {openEnvironmentsAt, openSettings, openShortcuts, SettingId} from "../dialogs";
import {changeSettings, dark, settings, Theme} from "../settings";
import {active, holdsWork, justSaved, storedCookies} from "../store";
import {CookieDialog} from "./CookieDialog";
import {Scripted} from "./ScriptedVariables";
import {COLLECTIONS_ICON} from "./Sidebar";

// 24×24 stroke paths for the preferences menu
const SLIDERS = 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4v6M9 14v6';
const KEYBOARD = 'M4 6h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zM7 10h.01M11 10h.01M15 10h.01M7 14h10';
const GLOBE = 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9s1.3-6.5 3.8-9';
const SUN = 'M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4';
const MOON = 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z';

function openPreferences(e: MouseEvent) {
    const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const items: MenuItem[] = [
        {label: 'Keyboard shortcuts', icon: KEYBOARD, run: openShortcuts},
        {label: 'Global variables', icon: GLOBE, run: () => openEnvironmentsAt(Scripted.Globals)},
        {label: 'Collection variables', icon: COLLECTIONS_ICON, run: () => openEnvironmentsAt(Scripted.Collection)},
        SEPARATOR,
        {
            label: dark() ? 'Switch to light theme' : 'Switch to dark theme',
            icon: dark() ? SUN : MOON,
            run: () => changeSettings({theme: dark() ? Theme.ThemeLight : Theme.ThemeDark}),
        },
    ];
    openContextMenu(box.right, box.top - 4, items, true);
}

export function StatusBar() {
    const [cookiesOpen, setCookiesOpen] = createSignal(false);

    return (
        <>
            <footer class="flex h-[26px] flex-none items-center gap-4 border-t border-border bg-surface px-4 type-small text-muted">
                <span class="flex items-center gap-2" role="status">
                    {/* changes made since saving matter more than the news that it was saved */}
                    <Show
                        when={holdsWork(active())}
                        fallback={
                            <Show when={justSaved() === active().id}>
                                <span class="flex items-center gap-2 motion-safe:animate-fade">
                                    <svg class="size-3.5 text-success" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                        <path d="M19 7 10 17l-5-5"/>
                                    </svg>
                                    Saved
                                </span>
                            </Show>
                        }
                    >
                        <StatusDot tone="muted"/>
                        Unsaved changes
                    </Show>
                </span>
                {/* said for as long as it lasts, as it is easy to forget */}
                <Show when={!settings().verifyTls}>
                    <button type="button" class="focus-ring text-warning" title="Change in Settings" onClick={() => openSettings(SettingId.VerifyTls)}>
                        TLS certificates not verified
                    </button>
                </Show>
                <span class="ml-auto">
                    <Show when={storedCookies().cookies?.length}>
                        {(count) => (
                            <button
                                type="button"
                                class="focus-ring hover:text-foreground"
                                aria-haspopup="dialog"
                                title={`Stored for ${storedCookies().site} and sent with this request`}
                                onClick={() => setCookiesOpen(true)}
                            >
                                {count() === 1 ? '1 cookie' : `${count()} cookies`}
                            </button>
                        )}
                    </Show>
                </span>
                <button type="button" class="focus-ring">Console</button>
                <button type="button" class="focus-ring -mr-2 flex h-5 w-8 items-center justify-center rounded-sm hover:text-foreground" aria-label="Preferences" aria-haspopup="menu" title="Preferences" onClick={openPreferences}>
                    <svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d={SLIDERS}/>
                    </svg>
                </button>
            </footer>
            <CookieDialog open={cookiesOpen()} onClose={() => setCookiesOpen(false)}/>
        </>
    );
}
