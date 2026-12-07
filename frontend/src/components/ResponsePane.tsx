import {createSignal, Show} from "solid-js";
import {panelId, StatusBadge, Tabs} from "../design-system";
import {formatSize, formatTime} from "../lib/format";
import {Menu} from "../menus";
import {active} from "../store";
import {ResponseBody} from "./ResponseBody";
import {ResponseHeaders} from "./ResponseHeaders";

enum Section {
    Body = 'body',
    Headers = 'headers',
    Cookies = 'cookies',
    Tests = 'tests',
}

const TABS = 'response';

const empty = 'flex min-h-0 flex-1 flex-col items-center justify-center text-faint';

const tone = (status: number) =>
    status >= 500 ? 'danger' : status >= 400 ? 'warning' : status >= 200 && status < 300 ? 'success' : 'info';

export function ResponsePane() {
    const [section, setSection] = createSignal(Section.Body);
    // Kept here so that it lasts from one response to the next.
    const [timingOpen, setTimingOpen] = createSignal(true);

    return (
        <section class="flex min-h-0 flex-col border-l border-border bg-well" aria-label="Response">
            <div class="flex min-h-[45px] flex-none flex-wrap items-center justify-between gap-2 border-b border-border bg-surface/15 px-3 py-1">
                <div class="flex items-center gap-4 whitespace-nowrap type-code text-muted select-text" role="status" data-menu={Menu.Text}>
                    <Show when={active().response}>
                        {(response) => (
                            <>
                                <StatusBadge tone={tone(response().status)} label={response().line}/>
                                <span>{formatTime(response().duration)}</span>
                                <span>{formatSize(response().size)}</span>
                                <Show when={response().attempts > 1}>
                                    <span>{response().attempts} attempts</span>
                                </Show>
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
                        {id: Section.Headers, label: 'Headers', count: String(active().response?.headers?.length || '')},
                        {id: Section.Cookies, label: 'Cookies'},
                        {id: Section.Tests, label: 'Tests'},
                    ]}
                />
            </div>
            <div id={panelId(TABS, Section.Body)} role="tabpanel" class="flex min-h-0 flex-1 flex-col overflow-auto" hidden={section() !== Section.Body}>
                <Show when={active().response} fallback={<p class="m-auto px-3 text-center break-words text-faint select-text" data-menu={Menu.Text}>{active().note}</p>}>
                    {(response) => <ResponseBody response={response()} timingOpen={timingOpen()} onToggleTiming={() => setTimingOpen((open) => !open)}/>}
                </Show>
            </div>
            <div id={panelId(TABS, Section.Headers)} role="tabpanel" class="flex min-h-0 flex-1 flex-col overflow-auto p-3" hidden={section() !== Section.Headers}>
                <Show when={active().response?.headers?.length} fallback={<p class="m-auto text-faint">No response headers to show.</p>}>
                    <ResponseHeaders headers={active().response?.headers ?? []}/>
                </Show>
            </div>
            <div id={panelId(TABS, Section.Cookies)} role="tabpanel" class={empty} hidden={section() !== Section.Cookies}><p>Cookies are not shown yet.</p></div>
            <div id={panelId(TABS, Section.Tests)} role="tabpanel" class={empty} hidden={section() !== Section.Tests}><p>Tests are not implemented yet.</p></div>
        </section>
    );
}
