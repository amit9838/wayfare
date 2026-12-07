import {createSignal, Show} from "solid-js";
import {Dropdown, Field, Input, panelId, Tabs} from "../design-system";
import {countRows} from "../lib/rows";
import {Menu} from "../menus";
import {active, AuthType, setAuth, setBody, setToken, Table} from "../store";
import {KeyValueTable} from "./KeyValueTable";

enum Section {
    Params = 'params',
    Headers = 'headers',
    Body = 'body',
    Auth = 'auth',
    Scripts = 'scripts',
    Settings = 'settings',
}

const TABS = 'request';

const panel = 'flex min-h-0 flex-1 flex-col gap-3 overflow-auto p-3';

export function RequestPane() {
    const [section, setSection] = createSignal(Section.Params);

    return (
        <section class="flex min-h-0 flex-col" aria-label="Request">
            <div class="flex min-h-[45px] flex-none items-center border-b border-border px-3 py-1">
                <Tabs
                    name={TABS}
                    label="Request sections"
                    value={section()}
                    onChange={setSection}
                    tabs={[
                        {id: Section.Params, label: 'Params', count: countRows(active().params)},
                        {id: Section.Headers, label: 'Headers', count: countRows(active().headers)},
                        {id: Section.Body, label: 'Body'},
                        {id: Section.Auth, label: 'Auth'},
                        {id: Section.Scripts, label: 'Scripts'},
                        {id: Section.Settings, label: 'Settings'},
                    ]}
                />
            </div>

            <div id={panelId(TABS, Section.Params)} role="tabpanel" class={panel} hidden={section() !== Section.Params}>
                <KeyValueTable table={Table.Params} rows={active().params} noun="Parameter" descriptions/>
                <p class="px-2 text-muted">
                    <Show when={active().source} fallback="Not saved yet">
                        {(source) => <>Saved to <code class="type-code" data-menu={Menu.Text}>{source().file}</code></>}
                    </Show>
                </p>
            </div>
            <div id={panelId(TABS, Section.Headers)} role="tabpanel" class={panel} hidden={section() !== Section.Headers}>
                <KeyValueTable table={Table.Headers} rows={active().headers} noun="Header"/>
            </div>
            <div id={panelId(TABS, Section.Body)} role="tabpanel" class={panel} hidden={section() !== Section.Body}>
                <textarea
                    class="focus-field w-full flex-1 resize-none rounded-md border border-border-strong bg-surface p-3 type-code placeholder:text-faint"
                    aria-label="Request body"
                    placeholder="Request body"
                    spellcheck="false"
                    value={active().body}
                    onInput={(e) => setBody(e.currentTarget.value)}
                />
            </div>
            <div id={panelId(TABS, Section.Auth)} role="tabpanel" class={panel} hidden={section() !== Section.Auth}>
                <div class="flex flex-col gap-2">
                    <span class="type-small text-muted">Type</span>
                    <Dropdown
                        label="Auth type"
                        value={active().auth}
                        options={Object.values(AuthType).map((value) => ({value}))}
                        onChange={setAuth}
                    />
                </div>
                <Show when={active().auth === AuthType.Bearer}>
                    <Field label="Token">
                        <Input type="password" value={active().token} onInput={(e) => setToken(e.currentTarget.value)}/>
                    </Field>
                </Show>
            </div>
            <div id={panelId(TABS, Section.Scripts)} role="tabpanel" class={[panel, 'items-center justify-center text-faint']} hidden={section() !== Section.Scripts}>
                <p>Scripts are not implemented yet.</p>
            </div>
            <div id={panelId(TABS, Section.Settings)} role="tabpanel" class={[panel, 'items-center justify-center text-faint']} hidden={section() !== Section.Settings}>
                <p>Request settings are not implemented yet.</p>
            </div>
        </section>
    );
}
