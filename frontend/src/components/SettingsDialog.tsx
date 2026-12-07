import {Show} from "solid-js";
import {Dropdown, Modal} from "../design-system";
import {setTheme, settingsError, theme, Theme} from "../settings";

const themeNames = {System: Theme.ThemeSystem, Dark: Theme.ThemeDark, Light: Theme.ThemeLight};
type ThemeName = keyof typeof themeNames;
const names = Object.keys(themeNames) as ThemeName[];

export function SettingsDialog(props: {open: boolean; onClose: () => void}) {
    return (
        <Modal title="Settings" open={props.open} onClose={props.onClose}>
            <h3 class="pb-2 type-label text-muted">Appearance</h3>
            <div class="flex items-center justify-between gap-4">
                <div>
                    <p>Theme</p>
                    <p class="type-small text-muted">System follows your computer's setting.</p>
                </div>
                <Dropdown
                    label="Theme"
                    class="min-w-[120px]"
                    value={names.find((name) => themeNames[name] === theme()) ?? 'Dark'}
                    options={names.map((value) => ({value}))}
                    onChange={(name) => setTheme(themeNames[name])}
                />
            </div>
            <Show when={settingsError()}>
                <p class="pt-3 type-small text-danger select-text" role="alert">{settingsError()}</p>
            </Show>
        </Modal>
    );
}
