import {Show} from "solid-js";
import {changeSettings, dark, Theme} from "../settings";
import {active, holdsWork, justSaved} from "../store";

export function StatusBar() {
    return (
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
                    <span class="size-1.5 rounded-full bg-muted" aria-hidden="true"/>
                    Unsaved changes
                </Show>
            </span>
            <button type="button" class="focus-ring ml-auto" onClick={() => changeSettings({theme: dark() ? Theme.ThemeLight : Theme.ThemeDark})}>{dark() ? 'Light theme' : 'Dark theme'}</button>
            <button type="button" class="focus-ring">Console</button>
        </footer>
    );
}
