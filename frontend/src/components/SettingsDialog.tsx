import {createSignal, Show} from "solid-js";
import {Dropdown, Modal, panelId, Switch, Tabs} from "../design-system";
import {changeSettings, settings, settingsError, Theme} from "../settings";
import {AboutSettings} from "./AboutSettings";
import {ShortcutSettings} from "./ShortcutSettings";

enum Section {
    Appearance = 'Appearance',
    Requests = 'Requests',
    Shortcuts = 'Shortcuts',
    About = 'About',
}

const TABS = 'settings';

const themeNames = {System: Theme.ThemeSystem, Dark: Theme.ThemeDark, Light: Theme.ThemeLight};
type ThemeName = keyof typeof themeNames;
const names = Object.keys(themeNames) as ThemeName[];
const RETRY_CHOICES = ['0', '1', '2', '3', '5'];

export function SettingsDialog(props: {open: boolean; onClose: () => void}) {
    const [section, setSection] = createSignal(Section.Appearance);

    return (
        <Modal title="Settings" size="lg" open={props.open} onClose={props.onClose}>
            <div class="flex h-[480px]">
                <div class="w-40 flex-none border-r border-border p-2">
                    <Tabs
                        name={TABS}
                        label="Settings sections"
                        vertical
                        value={section()}
                        onChange={setSection}
                        tabs={Object.values(Section).map((id) => ({id, label: id}))}
                    />
                </div>
                <div class="min-w-0 flex-1 overflow-auto p-4">
                    <Show when={settingsError()}>
                        <p class="pb-3 type-small text-danger select-text" role="alert">{settingsError()}</p>
                    </Show>

                    <div id={panelId(TABS, Section.Appearance)} role="tabpanel" aria-label={Section.Appearance} hidden={section() !== Section.Appearance}>
                        <div class="flex items-center justify-between gap-4">
                            <div>
                                <p>Theme</p>
                                <p class="type-small text-muted">System follows your computer's setting.</p>
                            </div>
                            <Dropdown
                                label="Theme"
                                class="min-w-[120px] flex-none"
                                value={names.find((name) => themeNames[name] === settings().theme) ?? 'Dark'}
                                options={names.map((value) => ({value}))}
                                onChange={(name) => changeSettings({theme: themeNames[name]})}
                            />
                        </div>
                    </div>

                    <div id={panelId(TABS, Section.Requests)} role="tabpanel" aria-label={Section.Requests} hidden={section() !== Section.Requests}>
                        <label class="flex items-center justify-between gap-4">
                            <span class="flex flex-col">
                                Follow redirects
                                <span class="type-small text-muted">When off, a 3xx response is shown as it arrives.</span>
                            </span>
                            <Switch class="flex-none" checked={settings().followRedirects} onChange={(e) => changeSettings({followRedirects: e.currentTarget.checked})}/>
                        </label>
                        <label class="mt-3 flex items-center justify-between gap-4 border-t border-border pt-3">
                            <span class="flex flex-col">
                                Reuse connections
                                <span class="type-small text-muted">
                                    Keeps a server's connection open for the next request, as browsers do. DNS, TCP and TLS then do not happen, so are not timed.
                                </span>
                            </span>
                            <Switch class="flex-none" checked={settings().reuseConnections} onChange={(e) => changeSettings({reuseConnections: e.currentTarget.checked})}/>
                        </label>
                        <div class="mt-3 flex items-center justify-between gap-4 border-t border-border pt-3">
                            <div>
                                <p>Retries</p>
                                <p class="type-small text-muted">
                                    After no response or a 429, 502, 503 or 504. A retried POST may run twice.
                                </p>
                            </div>
                            <Dropdown
                                label="Retries"
                                class="min-w-[72px] flex-none"
                                value={String(settings().retries)}
                                options={RETRY_CHOICES.map((value) => ({value}))}
                                onChange={(value) => changeSettings({retries: Number(value)})}
                            />
                        </div>
                    </div>

                    <div id={panelId(TABS, Section.Shortcuts)} role="tabpanel" aria-label={Section.Shortcuts} hidden={section() !== Section.Shortcuts}>
                        <ShortcutSettings/>
                    </div>

                    <div id={panelId(TABS, Section.About)} role="tabpanel" aria-label={Section.About} hidden={section() !== Section.About}>
                        <AboutSettings/>
                    </div>
                </div>
            </div>
        </Modal>
    );
}
