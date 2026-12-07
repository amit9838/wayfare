import {Show} from "solid-js";
import {Dropdown, Modal, Switch} from "../design-system";
import {changeSettings, settings, settingsError, Theme} from "../settings";

const themeNames = {System: Theme.ThemeSystem, Dark: Theme.ThemeDark, Light: Theme.ThemeLight};
type ThemeName = keyof typeof themeNames;
const names = Object.keys(themeNames) as ThemeName[];
const RETRY_CHOICES = ['0', '1', '2', '3', '5'];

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
                    value={names.find((name) => themeNames[name] === settings().theme) ?? 'Dark'}
                    options={names.map((value) => ({value}))}
                    onChange={(name) => changeSettings({theme: themeNames[name]})}
                />
            </div>
            <h3 class="pt-4 pb-2 type-label text-muted">Requests</h3>
            <label class="flex items-center justify-between gap-4">
                <span class="flex flex-col">
                    Follow redirects
                    <span class="type-small text-muted">When off, a 3xx response is shown as it arrives.</span>
                </span>
                <Switch class="flex-none" checked={settings().followRedirects} onChange={(e) => changeSettings({followRedirects: e.currentTarget.checked})}/>
            </label>
            <div class="flex items-center justify-between gap-4 pt-3">
                <div>
                    <p>Retries</p>
                    <p class="type-small text-muted">
                        After no response or a 429, 502, 503 or 504. A retried POST may run twice.
                    </p>
                </div>
                <Dropdown
                    label="Retries"
                    class="min-w-[120px] flex-none"
                    value={String(settings().retries)}
                    options={RETRY_CHOICES.map((value) => ({value}))}
                    onChange={(value) => changeSettings({retries: Number(value)})}
                />
            </div>
            <Show when={settingsError()}>
                <p class="pt-3 type-small text-danger select-text" role="alert">{settingsError()}</p>
            </Show>
        </Modal>
    );
}
