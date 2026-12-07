import {createSignal, Show} from "solid-js";
import {panelId, StatusBadge, Tabs} from "../design-system";
import {Menu} from "../menus";
import {active} from "../store";
import {ResponseBody} from "./ResponseBody";

enum Section {
    Body = 'body',
    Headers = 'headers',
    Cookies = 'cookies',
    Tests = 'tests',
}

const TABS = 'response';

const empty = 'flex min-h-0 flex-1 flex-col items-center justify-center text-faint';

export function ResponsePane() {
    const [section, setSection] = createSignal(Section.Body);

    return (
        <section class="flex min-h-0 flex-col border-l border-border" aria-label="Response">
            <div class="flex min-h-[45px] flex-none flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-1">
                <div class="flex items-center gap-4 whitespace-nowrap type-code text-muted select-text" role="status" data-menu={Menu.Text}>
                    <Show when={active().response}>
                        {(response) => (
                            <>
                                <StatusBadge tone="success" label={response().status}/>
                                <span>{response().time}</span>
                                <span>{response().size}</span>
                            </>
                        )}
                    </Show>
                </div>
                <Tabs
                    name={TABS}
                    label="Response sections"
                    value={section()}
                    onChange={setSection}
                    tabs={[
                        {id: Section.Body, label: 'Body'},
                        {id: Section.Headers, label: 'Headers'},
                        {id: Section.Cookies, label: 'Cookies'},
                        {id: Section.Tests, label: 'Tests', count: active().response?.tests},
                    ]}
                />
            </div>
            <div id={panelId(TABS, Section.Body)} role="tabpanel" class="flex min-h-0 flex-1 flex-col overflow-auto" hidden={section() !== Section.Body}>
                <Show when={active().response} fallback={<p class="m-auto text-faint select-text" data-menu={Menu.Text}>{active().note}</p>}>
                    {(response) => <ResponseBody response={response()}/>}
                </Show>
            </div>
            <div id={panelId(TABS, Section.Headers)} role="tabpanel" class={empty} hidden={section() !== Section.Headers}><p>No response headers to show.</p></div>
            <div id={panelId(TABS, Section.Cookies)} role="tabpanel" class={empty} hidden={section() !== Section.Cookies}><p>No cookies to show.</p></div>
            <div id={panelId(TABS, Section.Tests)} role="tabpanel" class={empty} hidden={section() !== Section.Tests}><p>No test details to show.</p></div>
        </section>
    );
}
