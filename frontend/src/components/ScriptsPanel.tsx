import {createMemo, createSignal, Show} from "solid-js";
import {Button, checkJavaScript, CodeEditor, Segmented, type CodeControls} from "../design-system";
import {Menu} from "../menus";
import {active, exportScripts, importScripts, setPre, setTests} from "../store";
import {ScriptGuide} from "./ScriptGuide";

/** Which of a request's two scripts is on screen; the values are what the switch says. */
enum Script {
    Before = 'Before request',
    After = 'After response',
}

const hints: Record<Script, string> = {
    [Script.Before]: "wa.environment.set('timestamp', Date.now());",
    [Script.After]: "wa.test('status is 200', () => wa.expect(wa.response.status).to.equal(200));",
};

const icon = 'size-4';

/** A request's scripts: one to run before it is sent, one on the response. */
export function ScriptsPanel() {
    const [script, setScript] = createSignal(Script.After);
    const [guideOpen, setGuideOpen] = createSignal(false);
    // what the last import or export did, or why it did not
    const [transfer, setTransfer] = createSignal<{text: string; failed: boolean}>();
    let editor: CodeControls | undefined;

    const before = () => script() === Script.Before;
    const source = () => (before() ? active().pre : active().tests);
    const problem = createMemo(() => checkJavaScript(source()));
    const line = (at: number) => source().slice(0, at).split('\n').length;

    async function transferScripts(run: () => Promise<string>) {
        try {
            const text = await run();
            setTransfer(text ? {text, failed: false} : undefined);
        } catch (error) {
            setTransfer({text: `${error instanceof Error ? error.message : error}`, failed: true});
        }
    }

    return (
        <>
            <div class="flex flex-none items-center">
                <Segmented name="script" label="Script" value={script()} options={Object.values(Script)} solid onChange={setScript}/>
            </div>
            <div class="relative min-h-0 flex-1" data-menu={Menu.Editor}>
                <CodeEditor
                    class="h-full"
                    label={before() ? 'Before request script' : 'After response script'}
                    placeholder={hints[script()]}
                    // one key for each script of each request, so that each keeps its own undo history
                    docKey={active().id * 2 + (before() ? 0 : 1)}
                    value={source()}
                    language="javascript"
                    check={checkJavaScript}
                    wrap
                    controls={(controls) => { editor = controls; }}
                    onChange={before() ? setPre : setTests}
                />
                {/* floats over the corner of the text, clear of the scrollbar */}
                <div class="absolute right-4 bottom-2 z-10 flex gap-0.5 rounded-md border border-border-strong bg-raised p-0.5" role="group" aria-label="Script tools">
                    <Button variant="ghost" size="tool" aria-label="Writing scripts" title="Writing scripts" onClick={() => setGuideOpen(true)}>
                        <svg class={icon} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2zM22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
                        </svg>
                    </Button>
                    <Button variant="ghost" size="tool" aria-label="Format" title="Format: indent the script" onClick={() => editor?.format()}>
                        <svg class={icon} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <path d="m3 8 4 4-4 4M21 6H11M21 12H11M21 18H11"/>
                        </svg>
                    </Button>
                    {/* a hairline that stops short of the edges */}
                    <span class="my-1 w-px flex-none bg-border-strong" aria-hidden="true"/>
                    <Button variant="ghost" size="tool" aria-label="Import scripts" title="Import the scripts of a request from a Postman collection…" onClick={() => transferScripts(importScripts)}>
                        <svg class={icon} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>
                        </svg>
                    </Button>
                    <Button variant="ghost" size="tool" aria-label="Export request" title="Export this request, scripts included, as a Postman collection…" onClick={() => transferScripts(exportScripts)}>
                        <svg class={icon} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>
                        </svg>
                    </Button>
                </div>
            </div>
            <Show when={problem()}>
                {(found) => (
                    <p class="flex-none type-small text-warning select-text" role="status">
                        Syntax error. Line {line(found().at)}: {found().message}.
                    </p>
                )}
            </Show>
            <Show when={transfer()}>
                {(done) => (
                    <p class={['flex-none type-small select-text', done().failed ? 'text-warning' : 'text-muted']} role="status">{done().text}</p>
                )}
            </Show>
            <ScriptGuide open={guideOpen()} onClose={() => setGuideOpen(false)}/>
        </>
    );
}
