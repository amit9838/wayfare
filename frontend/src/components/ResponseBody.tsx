import {Clipboard} from "@wailsio/runtime";
import {createMemo, createSignal, Show} from "solid-js";
import type {Response as HttpResponse} from "../../bindings/wayfare/internal/engine";
import {formatSize} from "../lib/format";
import {Button, CodeEditor, Modal, Segmented, type CodeControls, type CodeLanguage} from "../design-system";
import {EmptyResponse} from "./EmptyResponse";
import {isJsonType, prettify} from "../lib/pretty";
import {Menu} from "../menus";
import {active, CONTENT_TYPE} from "../store";
import {HtmlPreview} from "./HtmlPreview";
import {TimingChart, TIMING_DONE, TIMING_ID} from "./TimingChart";

/** The Content-Type without its parameters, such as the charset. */
export const mediaType = (response: HttpResponse) =>
    response.headers?.find((h) => h.key === CONTENT_TYPE)?.value.split(';')[0].trim() ?? '';

const isJson = (response: HttpResponse) => isJsonType(mediaType(response));

/** The ways a body can be shown: indented, as the server sent it, or drawn as a page. */
enum View {
    Pretty = 'Pretty',
    Raw = 'Raw',
    Preview = 'Preview',
}

const COPIED_FOR = 1500; // ms the tick stays

/** Copies the body as the server sent it. An icon, or words where there is room for them. */
function CopyBody(props: {response: HttpResponse; words?: boolean}) {
    const [copied, setCopied] = createSignal(false);
    let timer: number | undefined;
    const label = () => (copied() ? 'Copied' : props.response.truncated ? 'Copy shown body' : 'Copy body');

    const copy = async () => {
        await Clipboard.SetText(props.response.body);
        setCopied(true);
        clearTimeout(timer);
        timer = setTimeout(() => setCopied(false), COPIED_FOR);
    };

    return (
        <Show
            when={props.words}
            fallback={
                <Button variant="ghost" size="icon" aria-label={label()} title={label()} onClick={copy}>
                    <svg class="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <Show when={copied()} fallback={<><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2"/></>}>
                            <path class="motion-safe:animate-fade" d="M19 7 10 17l-5-5"/>
                        </Show>
                    </svg>
                </Button>
            }
        >
            <Button variant="ghost" size="sm" title={label()} onClick={copy}>
                <Show when={copied()} fallback="Copy"><span class="motion-safe:animate-fade">Copied</span></Show>
            </Button>
        </Show>
    );
}

/** The body over the whole window, with room to look through it. */
function FullBody(props: {
    response: HttpResponse;
    text: string;
    language: CodeLanguage;
    view: View;
    views: View[];
    onView: (view: View) => void;
    open: boolean;
    onClose: () => void;
}) {
    let editor: CodeControls | undefined;

    return (
        <Modal title="Response body" size="full" open={props.open} onClose={props.onClose}>
            {/* built only while open, so a large body is not drawn twice */}
            <Show when={props.open}>
                <div class="flex h-[33px] flex-none items-center justify-between gap-2 border-b border-border px-4">
                    <p class="min-w-0 truncate type-code-sm text-muted select-text">
                        {mediaType(props.response)} · {formatSize(props.response.size)}
                        <Show when={props.response.truncated}><span class="text-warning"> · only the start is shown</span></Show>
                    </p>
                    <div class="flex flex-none items-center gap-1">
                        <Show when={props.language === 'json' && props.view !== View.Preview}>
                            <Button variant="ghost" size="sm" onClick={() => editor?.collapse()}>Collapse all</Button>
                            <Button variant="ghost" size="sm" onClick={() => editor?.expand()}>Expand all</Button>
                        </Show>
                        <Segmented name="response-view-full" label="Body view" value={props.view} options={props.views} grouped onChange={props.onView}/>
                        <CopyBody response={props.response} words/>
                    </div>
                </div>
                <div class="min-h-0 flex-1 bg-well">
                    <Show
                        when={props.view === View.Preview}
                        fallback={
                            <CodeEditor
                                class="h-full"
                                label="Response body, full screen"
                                readOnly
                                docKey={active().id}
                                value={props.text}
                                language={props.language}
                                controls={(controls) => { editor = controls; }}
                            />
                        }
                    >
                        <HtmlPreview html={props.response.body} url={props.response.url}/>
                    </Show>
                </div>
            </Show>
        </Modal>
    );
}

export function ResponseBody(props: {response: HttpResponse; fresh: boolean; timingOpen: boolean; onToggleTiming: () => void}) {
    const pretty = createMemo(() => prettify(props.response.body, mediaType(props.response)));
    const [picked, setView] = createSignal(View.Pretty);
    const views = () => (mediaType(props.response).includes('html')
        ? [View.Pretty, View.Raw, View.Preview]
        : [View.Pretty, View.Raw]);
    // A choice made for another response may not be on offer for this one.
    const view = () => (views().includes(picked()) ? picked() : View.Pretty);
    const indented = () => (view() === View.Pretty ? pretty() : undefined);
    const text = () => indented()?.text ?? props.response.body;
    // Raw is plain for every type. In Pretty, a JSON type is coloured even when a
    // mistake keeps it from being indented.
    const language = (): CodeLanguage =>
        indented()?.language ?? (view() === View.Pretty && isJson(props.response) ? 'json' : 'text');
    const [full, setFull] = createSignal(false);
    // The button is in the body's bar, so with no body the chart stays.
    const timingHidden = () => !props.timingOpen && props.response.body !== '';
    const toggleLabel = () => (props.timingOpen ? 'Hide timing' : 'Show timing');
    // the body follows the status line in, and waits for the timing chart if that is showing;
    // will-change gives it a layer of its own, so that the fade is not repainted at every frame
    const entrance = () => (props.fresh ? 'motion-safe:animate-reveal motion-safe:will-change-[opacity]' : '');
    // one more in the chart's run: the bar, then the body a third of a beat behind it
    const after = (step = 0) => (props.fresh ? {'animation-delay': `calc(${timingHidden() ? '0ms' : TIMING_DONE} + var(--motion) * ${step})`} : {});

    return (
        <>
            <TimingChart response={props.response} fresh={props.fresh} hidden={timingHidden()}/>
            <Show when={props.response.truncated}>
                <p class="flex-none border-b border-border px-3 py-1 type-small text-warning">
                    Only the start of this {formatSize(props.response.size)} body is shown.
                </p>
            </Show>
            <Show
                when={props.response.body}
                fallback={
                    <EmptyResponse icon class={entrance()} style={after()}>
                        <p class="text-center text-faint">The response has no body.</p>
                    </EmptyResponse>
                }
            >
                <div class={['flex h-9 flex-none items-center justify-between gap-2 border-b border-border/50 bg-surface/15 px-3', entrance()]} style={after()}>
                    <div class="flex min-w-0 items-center gap-2">
                        <Button
                            variant="ghost"
                            size="icon"
                            class="-ml-1.5 flex-none"
                            aria-label={toggleLabel()}
                            title={toggleLabel()}
                            aria-expanded={props.timingOpen ? 'true' : 'false'}
                            aria-controls={TIMING_ID}
                            onClick={() => props.onToggleTiming()}
                        >
                            {/* the chart is above: up puts it away, down brings it back */}
                            <svg class={['size-3.5', {'rotate-180': props.timingOpen}]} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <path d="m6 9 6 6 6-6"/>
                            </svg>
                        </Button>
                        <h2 class="flex-none type-label text-muted uppercase">Body data</h2>
                        <code class="truncate type-code-sm text-faint" data-menu={Menu.Text}>{mediaType(props.response)}</code>
                    </div>
                    <div class="flex flex-none items-center gap-1">
                        <Segmented name="response-view" label="Body view" value={view()} options={views()} grouped onChange={setView}/>
                        <CopyBody response={props.response}/>
                        <Button variant="ghost" size="icon" aria-label="Full screen" title="Full screen" aria-haspopup="dialog" onClick={() => setFull(true)}>
                            <svg class="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>
                            </svg>
                        </Button>
                    </div>
                </div>
                <Show
                    when={view() === View.Preview}
                    fallback={
                        <div class={['min-h-[120px] flex-1', entrance()]} style={after(0.33)} data-menu={Menu.Response}>
                            <CodeEditor
                                class="h-full"
                                label="Response body"
                                readOnly
                                docKey={active().id}
                                value={text()}
                                language={language()}
                            />
                        </div>
                    }
                >
                    <div class={['min-h-[120px] flex-1', entrance()]} style={after(0.33)}>
                        <HtmlPreview html={props.response.body} url={props.response.url}/>
                    </div>
                </Show>
                <FullBody response={props.response} text={text()} language={language()} view={view()} views={views()} onView={setView} open={full()} onClose={() => setFull(false)}/>
            </Show>
        </>
    );
}
