import {createSignal, Show} from "solid-js";
import {StatusDot} from "../design-system";
import {openSettings, SettingId} from "../dialogs";
import {changeSettings, dark, settings, Theme} from "../settings";
import {active, holdsWork, justSaved, storedCookies} from "../store";
import {CookieDialog} from "./CookieDialog";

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
                <button type="button" class="focus-ring" onClick={() => changeSettings({theme: dark() ? Theme.ThemeLight : Theme.ThemeDark})}>{dark() ? 'Light theme' : 'Dark theme'}</button>
                <button type="button" class="focus-ring">Console</button>
            </footer>
            <CookieDialog open={cookiesOpen()} onClose={() => setCookiesOpen(false)}/>
        </>
    );
}
