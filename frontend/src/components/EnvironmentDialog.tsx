import {createMemo, createSignal, For, Show} from "solid-js";
import type {Environment, Variable} from "../../bindings/wayfare/internal/environment";
import {Button, Checkbox, Field, Input, Modal, panelId, Switch, Tabs} from "../design-system";
import {
    createEnvironment, deleteEnvironment, environmentError, environments, exportEnvironment, importEnvironment, saveEnvironment,
} from "../environments";
import {changeSettings, settings} from "../settings";

const TABS = 'environments';

const heading = 'h-7 border-b border-border px-2 text-left type-label text-muted';
const cellInput = 'focus-field h-[26px] w-full rounded-md px-2 type-code placeholder:text-faint';

function Icon(props: {path: string}) {
    return (
        <svg class="size-3.5 flex-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d={props.path}/>
        </svg>
    );
}

const PLUS = 'M12 5v14M5 12h14';
const BIN = 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5';
// an arrow into a tray, and one out of it
const IMPORT = 'M12 3v12M7 10l5 5 5-5M4 20h16';
const EXPORT = 'M12 15V3M7 8l5-5 5 5M4 20h16';

const BLANK: Variable = {key: '', value: '', off: false};

/** The variables of one environment, with a blank row at the end to add another. */
function Variables(props: {environment: Environment}) {
    const rows = () => [...(props.environment.variables ?? []), BLANK];
    const isBlankRow = (index: number) => index === rows().length - 1;

    const change = (index: number, part: Partial<Variable>) => {
        const variables = [...(props.environment.variables ?? [])];
        variables[index] = {...(variables[index] ?? BLANK), ...part};
        saveEnvironment({...props.environment, variables});
    };
    const remove = (index: number) =>
        saveEnvironment({...props.environment, variables: (props.environment.variables ?? []).filter((_, i) => i !== index)});

    return (
        <table class="w-full table-fixed border-collapse">
            <thead>
                <tr>
                    <th class={[heading, 'w-10']}><span class="sr-only">Include</span></th>
                    <th class={[heading, 'w-2/5']}>Name</th>
                    <th class={heading}>Value</th>
                    <th class={[heading, 'w-6']}><span class="sr-only">Remove</span></th>
                </tr>
            </thead>
            <tbody>
                {/* keyed by position, so that a row keeps the focus as it is typed in */}
                <For each={rows()} keyed={false}>
                    {(row, index) => (
                        <tr class="group h-[30px] border-b border-border last:border-b-0">
                            <td class="text-center">
                                <Checkbox
                                    aria-label="Include variable"
                                    checked={!isBlankRow(index) && !row().off}
                                    disabled={isBlankRow(index)}
                                    onChange={(e) => change(index, {off: !e.currentTarget.checked})}
                                />
                            </td>
                            <For each={['key', 'value'] as const}>
                                {(field) => (
                                    <td>
                                        <input
                                            type="text"
                                            class={cellInput}
                                            aria-label={field === 'key' ? 'Variable name' : 'Variable value'}
                                            autocomplete="off"
                                            spellcheck="false"
                                            placeholder={isBlankRow(index) ? (field === 'key' ? 'Name' : 'Value') : ''}
                                            value={row()[field]}
                                            onInput={(e) => change(index, {[field]: e.currentTarget.value})}
                                        />
                                    </td>
                                )}
                            </For>
                            <td>
                                <button
                                    type="button"
                                    class={['focus-ring rounded-sm px-1 text-faint opacity-0 group-hover:opacity-100 hover:bg-selected hover:text-foreground focus-visible:opacity-100', {invisible: isBlankRow(index)}]}
                                    aria-label="Remove variable"
                                    onClick={() => remove(index)}
                                >
                                    ×
                                </button>
                            </td>
                        </tr>
                    )}
                </For>
            </tbody>
        </table>
    );
}

export function EnvironmentDialog(props: {open: boolean; onClose: () => void}) {
    const [picked, setPicked] = createSignal('');
    // the one picked, or else the one in use, or else the first
    const shown = createMemo(() =>
        environments().find((e) => e.id === picked()) ?? environments().find((e) => e.id === settings().environment) ?? environments()[0]);
    // the id of the environment asked about before it is deleted
    const [deleting, setDeleting] = createSignal('');

    // what the last import or export did, shown with the environment it was about
    const [done, setDone] = createSignal<{id: string; message: string}>();

    const add = async () => {
        const id = await createEnvironment();
        if (id) setPicked(id);
    };
    const bringIn = async () => {
        const added = await importEnvironment();
        if (!added) return;
        setPicked(added.id);
        setDone({id: added.id, message: `Imported “${added.name}”. Turn on “In use” to fill its values in.`});
    };
    const writeOut = async (id: string) => {
        const written = await exportEnvironment(id);
        if (written) setDone({id, message: `Written to ${written.path}. The file holds every value, keys and passwords included.`});
    };

    return (
        <Modal title="Environments" size="lg" open={props.open} onClose={props.onClose}>
            <div class="flex h-[480px]">
                <div class="flex w-44 flex-none flex-col gap-2 overflow-auto border-r border-border p-2">
                    <Tabs
                        name={TABS}
                        label="Environments"
                        vertical
                        value={shown()?.id ?? ''}
                        onChange={setPicked}
                        tabs={environments().map((e) => ({id: e.id, label: e.name, tick: e.id === settings().environment ? 'In use' : undefined}))}
                    />
                    <Button size="sm" onClick={() => void add()}><Icon path={PLUS}/>New environment</Button>
                    <Button size="sm" class="mt-auto flex-none" onClick={() => void bringIn()}><Icon path={IMPORT}/>Import JSON</Button>
                </div>
                <div class="min-w-0 flex-1 overflow-auto p-4">
                    <Show when={environmentError()}>
                        <p class="pb-3 type-small break-words text-danger select-text" role="alert">{environmentError()}</p>
                    </Show>
                    <Show
                        when={shown()}
                        fallback={<p class="text-muted">No environments yet. Make one, then write a variable as <code class="type-code">{'{{name}}'}</code> in a request.</p>}
                    >
                        {(environment) => (
                            <div id={panelId(TABS, environment().id)} role="tabpanel" aria-label={environment().name} class="flex flex-col gap-3">
                                <div class="flex items-end gap-3">
                                    <Field label="Name" class="min-w-0 flex-1">
                                        <Input
                                            value={environment().name}
                                            onChange={(e) => {
                                                const name = e.currentTarget.value.trim();
                                                if (name) saveEnvironment({...environment(), name});
                                                else e.currentTarget.value = environment().name;
                                            }}
                                        />
                                    </Field>
                                    <label class="flex h-9 flex-none items-center gap-2 type-small text-muted">
                                        In use
                                        <Switch
                                            checked={settings().environment === environment().id}
                                            onChange={(e) => changeSettings({environment: e.currentTarget.checked ? environment().id : ''})}
                                        />
                                    </label>
                                </div>
                                <Variables environment={environment()}/>
                                <p class="type-small text-faint">Kept on this computer, outside your collections, as plain text.</p>
                                <Show when={done()?.id === environment().id}>
                                    <p class="type-small break-words text-muted select-text" role="status">{done()?.message}</p>
                                </Show>
                                <div class="flex items-center justify-end gap-2">
                                    <Show when={deleting() !== environment().id}>
                                        <Button size="sm" class="mr-auto" onClick={() => void writeOut(environment().id)}><Icon path={EXPORT}/>Export JSON</Button>
                                    </Show>
                                    <Show
                                        when={deleting() === environment().id}
                                        fallback={<Button variant="danger" size="sm" onClick={() => setDeleting(environment().id)}><Icon path={BIN}/>Delete environment</Button>}
                                    >
                                        <p class="type-small text-muted">Delete “{environment().name}” and its variables?</p>
                                        <Button size="sm" onClick={() => setDeleting('')}>Cancel</Button>
                                        <Button variant="danger" size="sm" onClick={() => void deleteEnvironment(environment().id)}>Delete</Button>
                                    </Show>
                                </div>
                            </div>
                        )}
                    </Show>
                </div>
            </div>
        </Modal>
    );
}
