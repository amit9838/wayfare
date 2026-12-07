import {createSignal, Show} from "solid-js";
import {Dropdown, Field, Input, Tabs} from "../design-system";
import {countRows} from "../lib/rows";
import {active, setAuth, setBody, setToken} from "../store";
import {KeyValueTable} from "./KeyValueTable";

type Section = 'params' | 'headers' | 'body' | 'auth' | 'scripts' | 'settings';

const panel = 'flex min-h-0 flex-1 flex-col gap-3 overflow-auto p-3';

export function RequestPane() {
    const [section, setSection] = createSignal<Section>('params');

    return (
        <section class="flex min-h-0 flex-col" aria-label="Request">
            <div class="flex min-h-[45px] flex-none items-center border-b border-border px-3 py-1">
                <Tabs
                    name="request"
                    label="Request sections"
                    value={section()}
                    onChange={setSection}
                    tabs={[
                        {id: 'params', label: 'Params', count: countRows(active().params)},
                        {id: 'headers', label: 'Headers', count: countRows(active().headers)},
                        {id: 'body', label: 'Body'},
                        {id: 'auth', label: 'Auth'},
                        {id: 'scripts', label: 'Scripts'},
                        {id: 'settings', label: 'Settings'},
                    ]}
                />
            </div>

            <div id="request-params" role="tabpanel" class={panel} hidden={section() !== 'params'}>
                <KeyValueTable table="params" rows={active().params} noun="Parameter" descriptions/>
                <p class="px-2 text-muted">
                    <Show when={active().source} fallback="Not saved yet">
                        {(source) => <>Saved to <code class="type-code" data-menu="text">{source().file}</code></>}
                    </Show>
                </p>
            </div>
            <div id="request-headers" role="tabpanel" class={panel} hidden={section() !== 'headers'}>
                <KeyValueTable table="headers" rows={active().headers} noun="Header"/>
            </div>
            <div id="request-body" role="tabpanel" class={panel} hidden={section() !== 'body'}>
                <textarea
                    class="focus-field w-full flex-1 resize-none rounded-md border border-border-strong bg-surface p-3 type-code placeholder:text-faint"
                    aria-label="Request body"
                    placeholder="Request body"
                    spellcheck="false"
                    value={active().body}
                    onInput={(e) => setBody(e.currentTarget.value)}
                />
            </div>
            <div id="request-auth" role="tabpanel" class={panel} hidden={section() !== 'auth'}>
                <div class="flex flex-col gap-2">
                    <span class="type-small text-muted">Type</span>
                    <Dropdown
                        label="Auth type"
                        value={active().auth}
                        options={[{value: 'No auth'}, {value: 'Bearer token'}]}
                        onChange={setAuth}
                    />
                </div>
                <Show when={active().auth === 'Bearer token'}>
                    <Field label="Token">
                        <Input type="password" value={active().token} onInput={(e) => setToken(e.currentTarget.value)}/>
                    </Field>
                </Show>
            </div>
            <div id="request-scripts" role="tabpanel" class={[panel, 'items-center justify-center text-faint']} hidden={section() !== 'scripts'}>
                <p>Scripts are not implemented yet.</p>
            </div>
            <div id="request-settings" role="tabpanel" class={[panel, 'items-center justify-center text-faint']} hidden={section() !== 'settings'}>
                <p>Request settings are not implemented yet.</p>
            </div>
        </section>
    );
}
