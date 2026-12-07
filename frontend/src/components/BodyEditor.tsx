import {createMemo, Show} from "solid-js";
import {Button, CodeEditor, Dropdown} from "../design-system";
import {formatJson} from "../lib/json";
import {Menu} from "../menus";
import {active, BodyType, setBody, setBodyType} from "../store";

const check = (text: string) => (text.trim() ? formatJson(text).problem : undefined);

export function BodyEditor() {
    const isJson = () => active().bodyType === BodyType.Json;
    const result = createMemo(() => (isJson() && active().body.trim() ? formatJson(active().body) : undefined));
    const line = (at: number) => active().body.slice(0, at).split('\n').length;

    return (
        <>
            <div class="flex flex-none items-center gap-3">
                <Dropdown
                    label="Body type"
                    class="min-w-[100px] flex-none"
                    value={active().bodyType}
                    options={Object.values(BodyType).map((value) => ({value}))}
                    onChange={setBodyType}
                />
                <p class="min-w-0 flex-1 type-small text-warning select-text" role="status">
                    <Show when={result()?.problem}>
                        {(problem) => <>Not valid JSON. Line {line(problem().at)}: {problem().message}.</>}
                    </Show>
                </p>
                <Show when={isJson()}>
                    <Button disabled={!result()?.text} onClick={() => setBody(result()!.text!)}>Format</Button>
                </Show>
            </div>
            <div class="min-h-0 flex-1" data-menu={Menu.Editor}>
                <CodeEditor
                    class="h-full"
                    label="Request body"
                    placeholder="Request body"
                    docKey={active().id}
                    value={active().body}
                    language={isJson() ? 'json' : 'text'}
                    check={isJson() ? check : undefined}
                    onChange={setBody}
                />
            </div>
        </>
    );
}
