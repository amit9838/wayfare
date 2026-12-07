// The user's settings. Go keeps them on disk; this holds them for the screen
// and applies them.
import {createSignal} from "solid-js";
import {SettingsService, Theme} from "../bindings/wayfare";

export {Theme};

const systemDark = window.matchMedia('(prefers-color-scheme: dark)');

const [theme, showTheme] = createSignal(Theme.ThemeDark);
const [dark, setDark] = createSignal(true);
const [settingsError, setError] = createSignal('');
export {theme, dark, settingsError};

let chosen = Theme.ThemeDark; // readable at once, unlike the signal

function apply(next: Theme) {
    chosen = next;
    const isDark = next === Theme.ThemeSystem ? systemDark.matches : next === Theme.ThemeDark;
    document.documentElement.dataset.theme = isDark ? Theme.ThemeDark : Theme.ThemeLight;
    showTheme(next);
    setDark(isDark);
}

systemDark.addEventListener('change', () => apply(chosen));

export async function loadSettings() {
    try {
        apply((await SettingsService.Load()).theme);
    } catch (error) {
        setError(`Settings could not be loaded. ${error}`);
    }
}

export function setTheme(next: Theme) {
    apply(next);
    SettingsService.Save({theme: next}).then(
        () => setError(''),
        (error) => setError(`Settings could not be saved. ${error}`),
    );
}
