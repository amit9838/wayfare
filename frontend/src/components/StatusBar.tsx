import {createSignal} from "solid-js";
import {workspace} from "../sample";

export function StatusBar() {
    const [theme, setTheme] = createSignal<'dark' | 'light'>('dark');
    const toggle = () => {
        const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
        document.documentElement.dataset.theme = next;
        setTheme(next);
    };

    return (
        <footer class="flex h-[26px] flex-none items-center gap-4 border-t border-border bg-surface px-4 type-small text-muted">
            <span>{workspace.changes}</span>
            <span>{workspace.cookies}</span>
            <button type="button" class="focus-ring ml-auto" onClick={toggle}>{theme() === 'dark' ? 'Light theme' : 'Dark theme'}</button>
            <button type="button" class="focus-ring">Console</button>
        </footer>
    );
}
