import {workspace} from "../sample";
import {dark, setTheme, Theme} from "../settings";

export function StatusBar() {
    return (
        <footer class="flex h-[26px] flex-none items-center gap-4 border-t border-border bg-surface px-4 type-small text-muted">
            <span>{workspace.cookies}</span>
            <button type="button" class="focus-ring ml-auto" onClick={() => setTheme(dark() ? Theme.ThemeLight : Theme.ThemeDark)}>{dark() ? 'Light theme' : 'Dark theme'}</button>
            <button type="button" class="focus-ring">Console</button>
        </footer>
    );
}
