import {createMemo, createSignal, Show} from "solid-js";
import {Button, checkJavaScript, CodeEditor, Dropdown, Field, Input, panelId, Tabs, type CodeControls} from "../design-system";
import {countRows} from "../lib/rows";
import {Menu} from "../menus";
import {active, AuthType, holdsBody, setAuth, setTests, setToken, Table} from "../store";
import {BodyEditor} from "./BodyEditor";
import {KeyValueTable} from "./KeyValueTable";
import {RequestSettings} from "./RequestSettings";
import {ScriptGuide} from "./ScriptGuide";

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
    const [guideOpen, setGuideOpen] = createSignal(false);
    let scriptEditor: CodeControls | undefined;
    const scriptProblem = createMemo(() => checkJavaScript(active().tests));
    const scriptLine = (at: number) => active().tests.slice(0, at).split('\n').length;

    return (
        <section class="flex min-h-0 flex-col bg-pane" aria-label="Request">
            <div class="flex min-h-[34px] flex-none items-center border-b border-border px-3 py-0.5">
                <Tabs
                    name={TABS}
                    label="Request sections"
                    value={section()}
                    onChange={setSection}
                    tabs={[
                        {id: Section.Params, label: 'Params', count: countRows(active().params)},
                        {id: Section.Headers, label: 'Headers', count: countRows(active().headers)},
                        {id: Section.Body, label: 'Body', dot: holdsBody(active()) ? 'Has a body' : undefined},
                        {id: Section.Auth, label: 'Auth', dot: active().auth === AuthType.Bearer ? 'Signs in with a token' : undefined},
                        {id: Section.Scripts, label: 'Scripts', dot: active().tests.trim() ? 'Has a script' : undefined},
                        {id: Section.Settings, label: 'Settings'},
                    ]}
                />
            </div>

            <div id={panelId(TABS, Section.Params)} role="tabpanel" class={panel} hidden={section() !== Section.Params}>
                <KeyValueTable table={Table.Params} rows={active().params} noun="Parameter" descriptions/>
            </div>
            <div id={panelId(TABS, Section.Headers)} role="tabpanel" class={panel} hidden={section() !== Section.Headers}>
                <KeyValueTable table={Table.Headers} rows={active().headers} noun="Header"/>
            </div>
            <div id={panelId(TABS, Section.Body)} role="tabpanel" class={panel} hidden={section() !== Section.Body}>
                <BodyEditor/>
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
            <div id={panelId(TABS, Section.Scripts)} role="tabpanel" class={panel} hidden={section() !== Section.Scripts}>
                <div class="relative min-h-0 flex-1" data-menu={Menu.Editor}>
                    <CodeEditor
                        class="h-full"
                        label="Test script"
                        placeholder="test('status is 200', () => expect(response.status).toBe(200));"
                        docKey={active().id}
                        value={active().tests}
                        language="javascript"
                        check={checkJavaScript}
                        wrap
                        controls={(controls) => { scriptEditor = controls; }}
                        onChange={setTests}
                    />
                    {/* floats over the corner of the text, clear of the scrollbar */}
                    <div class="absolute right-4 bottom-2 z-10 flex gap-0.5 rounded-md border border-border-strong bg-raised p-0.5" role="group" aria-label="Script tools">
                        <Button variant="ghost" size="tool" aria-label="Writing tests" title="Writing tests" onClick={() => setGuideOpen(true)}>
                            <svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2zM22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
                            </svg>
                        </Button>
                        {/* a hairline that stops short of the edges */}
                        <span class="my-1 w-px flex-none bg-border-strong" aria-hidden="true"/>
                        <Button variant="ghost" size="tool" aria-label="Format" title="Format: indent the script" onClick={() => scriptEditor?.format()}>
                            <svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <path d="m3 8 4 4-4 4M21 6H11M21 12H11M21 18H11"/>
                            </svg>
                        </Button>
                    </div>
                </div>
                <Show when={scriptProblem()}>
                    {(problem) => (
                        <p class="flex-none type-small text-warning select-text" role="status">
                            Syntax error. Line {scriptLine(problem().at)}: {problem().message}.
                        </p>
                    )}
                </Show>
                <ScriptGuide open={guideOpen()} onClose={() => setGuideOpen(false)}/>
            </div>
            <div id={panelId(TABS, Section.Settings)} role="tabpanel" class={panel} hidden={section() !== Section.Settings}>
                <RequestSettings/>
            </div>
        </section>
    );
}
