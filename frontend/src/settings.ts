// The user's settings. Go keeps them on disk; this holds them for the screen
// and applies them.
import {createSignal} from "solid-js";
import {SettingsService, Theme, type Settings} from "../bindings/wayfare";
import {setMotion} from "./design-system/motion";

/** The icon of Settings: a cog (24×24 stroke path). */
export const SETTINGS_ICON = 'M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2zM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6';

export {Theme};

const systemDark = window.matchMedia('(prefers-color-scheme: dark)');

// What Go starts with, until the saved settings arrive.
let saved: Settings = {theme: Theme.ThemeDark, animations: true, followRedirects: true, retries: 0, reuseConnections: false, cookies: true, timeout: 30, verifyTls: true, collection: '', environment: ''}; // readable at once, unlike the signal

const [settings, show] = createSignal<Settings>(saved);
const [dark, setDark] = createSignal(true);
const [settingsError, setError] = createSignal('');
export {settings, dark, settingsError};

function apply(next: Settings) {
    saved = next;
    const isDark = next.theme === Theme.ThemeSystem ? systemDark.matches : next.theme === Theme.ThemeDark;
    document.documentElement.dataset.theme = isDark ? Theme.ThemeDark : Theme.ThemeLight;
    setMotion(next.animations);
    show(next);
    setDark(isDark);
}

systemDark.addEventListener('change', () => apply(saved));

export async function loadSettings() {
    try {
        apply(await SettingsService.Load());
    } catch (error) {
        setError(`Settings could not be loaded. ${error}`);
    }
}

export function changeSettings(change: Partial<Settings>) {
    apply({...saved, ...change});
    SettingsService.Save(saved).then(
        () => setError(''),
        (error) => setError(`Settings could not be saved. ${error}`),
    );
}
