import {Clipboard} from "@wailsio/runtime";
import {createMemo, createSignal, Show} from "solid-js";
import {Format} from "../../bindings/wayfare/internal/envtransfer";
import {Button, CodeEditor, Dropdown, Field, Input} from "../design-system";
import {formatJson} from "../lib/json";
import {
    environments, exportEnvironmentFile, exportEnvironmentText, importEnvironmentFile, importEnvironmentText, type Transferred,
} from "../environments";

// 24×24 stroke paths
const BACK = 'M15 6l-6 6 6 6';
const IMPORT = 'M12 3v12M7 10l5 5 5-5M4 20h16';
const EXPORT = 'M12 15V3M7 8l5-5 5 5M4 20h16';
const COPY = 'M9 9h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1zM16 9V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3';

/** What each format is called, in the order to show them, and what to know about it. */
const formats: {format: Format; label: string; note: string; placeholder: string}[] = [
    {
        format: Format.Wayfare,
        label: 'Wayfare',
        note: 'Wayfare\'s own JSON: every variable, with its off and secret marks.',
        placeholder: 'Paste a Wayfare environment (JSON)',
    },
    {
        format: Format.Postman,
        label: 'Postman',
        note: 'Postman environment JSON. Bruno reads and writes it too.',
        placeholder: 'Paste a Postman environment (JSON)',
    },
    {
        format: Format.Bruno,
        label: 'Bruno',
        note: 'Bruno\'s .bru environment file. It has no name of its own, so give one below.',
        placeholder: 'Paste a Bruno environment (.bru)',
    },
];

const labels = formats.map((f) => f.label);

/** The page for bringing environments in and taking them out, in the format of another tool. */
export function EnvironmentTransfer(props: {
    /** The environment to export, to start with. */
    id: string;
    onBack: () => void;
    /** An environment was added; the dialog shows it. */
    onImported: (added: Transferred) => void;
}) {
    const [label, setLabel] = createSignal(labels[0]);
    const current = () => formats.find((f) => f.label === label())!;
    const [text, setText] = createSignal('');
    // The two JSON formats are checked as they are written, so that a stray quote or comma shows before Import.
    const isJson = () => current().format !== Format.Bruno;
    const checked = createMemo(() => (isJson() && text().trim() ? formatJson(text()) : undefined));
    const problem = () => checked()?.problem;
    const line = (at: number) => text().slice(0, at).split('\n').length;
    const check = (source: string) => (source.trim() ? formatJson(source).problem : undefined);
    const [name, setName] = createSignal('');
    const [exportName, setExportName] = createSignal(environments().find((e) => e.id === props.id)?.name ?? environments()[0]?.name ?? '');
    const exportId = () => environments().find((e) => e.name === exportName())?.id ?? '';
    // what the last action did, and whether it went wrong
    const [result, setResult] = createSignal<{message: string; failed: boolean}>();
    const [busy, setBusy] = createSignal(false);

    // runs an action, and says how it went; the error is Go's own words
    const run = async (action: () => Promise<string | undefined>) => {
        setBusy(true);
        try {
            const message = await action();
            setResult(message ? {message, failed: false} : undefined);
        } catch (error) {
            setResult({message: error instanceof Error ? error.message : String(error), failed: true});
        } finally {
            setBusy(false);
        }
    };

    const imported = (added: Transferred) => {
        props.onImported(added);
        return `Imported “${added.name}”. Make it active to fill its values in.`;
    };
    const importFile = () => run(async () => {
        const added = await importEnvironmentFile(current().format);
        return added ? imported(added) : undefined;
    });
    const importPasted = () => run(async () => {
        const added = await importEnvironmentText(current().format, text(), name());
        setText('');
        return imported(added);
    });
    const exportFile = () => run(async () => {
        const written = await exportEnvironmentFile(exportId(), current().format);
        return written ? `Written to ${written.path}. Secret values are left out; every other value is in the file.` : undefined;
    });
    const copy = () => run(async () => {
        await Clipboard.SetText(text());
        return 'Copied.';
    });
    const exportText = () => run(async () => {
        setText(await exportEnvironmentText(exportId(), current().format));
        return 'Shown in the box. Secret values are left out; every other value is in the text.';
    });

    return (
        <div class="flex h-[480px] flex-col gap-3 p-4">
            <div class="flex items-center gap-3">
                <Button variant="ghost" size="sm" onClick={props.onBack}>
                    <svg class="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={BACK}/></svg>
                    Environments
                </Button>
                <span class="ml-auto type-small text-muted">Format</span>
                <Dropdown label="Format" size="sm" class="w-32" value={label()} options={labels.map((value) => ({value}))} onChange={setLabel}/>
            </div>
            <div class="flex items-center gap-3">
                <p class="min-w-0 flex-1 type-small text-faint">{current().note}</p>
                <Show when={isJson()}>
                    {/* it indents what it can read, and mends what JSON does not allow, such as a trailing comma */}
                    <Button size="sm" class="flex-none" disabled={!checked()?.text} onClick={() => { const pretty = checked()?.text; if (pretty) setText(pretty); }}>Prettify</Button>
                </Show>
                <Button size="sm" class="flex-none" disabled={busy() || !text()} onClick={() => void copy()}><IconPath path={COPY}/>Copy</Button>
            </div>
            <CodeEditor
                class="min-h-0 flex-1"
                label="Environment text"
                placeholder={current().placeholder}
                docKey={0}
                value={text()}
                language={isJson() ? 'json' : 'text'}
                check={isJson() ? check : undefined}
                onChange={setText}
            />
            <Show when={isJson() && text().trim()}>
                <p class={['type-small', problem() ? 'text-danger' : 'text-success']} role="status">
                    {problem() ? `Line ${line(problem()!.at)}: ${problem()!.message}` : 'Valid JSON'}
                </p>
            </Show>
            <Show when={current().format === Format.Bruno}>
                <Field label="Name for the imported environment">
                    <Input value={name()} placeholder="Imported" onInput={(e) => setName(e.currentTarget.value)}/>
                </Field>
            </Show>
            <div class="flex items-center gap-2">
                <Button variant="primary" size="sm" disabled={busy() || !text().trim() || !!problem()} onClick={() => void importPasted()}><IconPath path={IMPORT}/>Import text</Button>
                <Button size="sm" disabled={busy()} onClick={() => void importFile()}>Import from file…</Button>
                <span class="mx-1 h-5 w-px bg-border" aria-hidden="true"/>
                <Dropdown label="Environment to export" size="sm" class="min-w-0" value={exportName()} options={environments().map((e) => ({value: e.name}))} onChange={setExportName}/>
                <Button size="sm" disabled={busy() || !exportId()} onClick={() => void exportText()}>Show text</Button>
                <Button size="sm" disabled={busy() || !exportId()} onClick={() => void exportFile()}><IconPath path={EXPORT}/>Export to file…</Button>
            </div>
            <p
                class={['min-h-4 type-small break-words select-text', result()?.failed ? 'text-danger' : 'text-muted']}
                role={result()?.failed ? 'alert' : 'status'}
            >
                {result()?.message}
            </p>
        </div>
    );
}

function IconPath(props: {path: string}) {
    return (
        <svg class="size-3.5 flex-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d={props.path}/>
        </svg>
    );
}
