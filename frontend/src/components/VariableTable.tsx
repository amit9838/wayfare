import {createSignal, For, Show} from "solid-js";
import type {Variable} from "../../bindings/wayfare/internal/environment";
import {Button, Checkbox} from "../design-system";

const heading = 'h-7 border-b border-border px-2 text-left type-label text-muted';
const input = 'focus-field h-8 w-full rounded-md border border-border bg-field px-2.5 type-code placeholder:text-faint';

const EYE = 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z';
const EYE_OFF = 'M3 3l18 18M10.6 6.1A9.8 9.8 0 0 1 12 6c6.5 0 10 6 10 6a17 17 0 0 1-3.2 3.9M6.6 6.7C3.8 8.4 2 12 2 12s3.5 6 10 6c1.7 0 3.2-.4 4.5-1M9.9 9.9a3 3 0 0 0 4.2 4.2';
const PLUS = 'M12 5v14M5 12h14';

function Glyph(props: {path: string}) {
    return (
        <svg class="size-3.5 flex-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d={props.path}/>
        </svg>
    );
}

const BLANK: Variable = {key: '', value: '', off: false, secret: false};

/**
 * Variables that are edited in place, in boxed fields, and added with a button.
 * With `include`, each row has a box that switches it off.
 * With `typed`, each row also says whether it is a Default or a Secret variable (a secret
 * is hidden until its eye is clicked).
 */
export function VariableTable(props: {rows: Variable[]; onChange: (rows: Variable[]) => void; include?: boolean; typed?: boolean}) {
    // the rows whose secret value is showing
    const [shown, setShown] = createSignal<ReadonlySet<number>>(new Set());
    const toggleShown = (index: number) => setShown((now) => {
        const next = new Set(now);
        if (!next.delete(index)) next.add(index);
        return next;
    });

    const change = (index: number, part: Partial<Variable>) => {
        const next = [...props.rows];
        next[index] = {...next[index], ...part};
        props.onChange(next);
    };
    const remove = (index: number) => {
        setShown(new Set<number>());
        props.onChange(props.rows.filter((_, i) => i !== index));
    };

    return (
        <>
        <table class="w-full table-fixed border-collapse">
            <thead>
                <tr>
                    <Show when={props.include}>
                        <th class={[heading, 'w-10']}><span class="sr-only">Include</span></th>
                    </Show>
                    <th class={[heading, 'w-2/5']}>NAME</th>
                    <th class={heading}>VALUE</th>
                    <Show when={props.typed}>
                        <th class={[heading, 'w-24']}>TYPE</th>
                    </Show>
                    <th class={[heading, 'w-6']}><span class="sr-only">Remove</span></th>
                </tr>
            </thead>
            <tbody>
                {/* keyed by position, so that a row keeps the focus as it is typed in */}
                <For each={props.rows} keyed={false}>
                    {(row, index) => (
                        <tr class="group h-11">
                            <Show when={props.include}>
                                <td class="text-center">
                                    <Checkbox
                                        aria-label="Include variable"
                                        checked={!row().off}
                                        onChange={(e) => change(index, {off: !e.currentTarget.checked})}
                                    />
                                </td>
                            </Show>
                            <For each={['key', 'value'] as const}>
                                {(field) => (
                                    <td class="pr-2">
                                        <div class="relative">
                                            <input
                                                type={field === 'value' && row().secret && !shown().has(index) ? 'password' : 'text'}
                                                class={[input, {'pr-8': field === 'value' && row().secret}]}
                                                aria-label={field === 'key' ? 'Variable name' : 'Variable value'}
                                                autocomplete="off"
                                                spellcheck="false"
                                                value={row()[field]}
                                                onInput={(e) => change(index, {[field]: e.currentTarget.value})}
                                            />
                                            <Show when={field === 'value' && row().secret}>
                                                <button
                                                    type="button"
                                                    class="focus-ring absolute inset-y-0 right-1 my-auto flex size-6 items-center justify-center rounded-sm text-faint hover:text-foreground"
                                                    aria-label={shown().has(index) ? 'Hide value' : 'Show value'}
                                                    onClick={() => toggleShown(index)}
                                                >
                                                    <Glyph path={shown().has(index) ? EYE_OFF : EYE}/>
                                                </button>
                                            </Show>
                                        </div>
                                    </td>
                                )}
                            </For>
                            <Show when={props.typed}>
                                <td>
                                    <button
                                        type="button"
                                        class={['focus-ring rounded-full px-2.5 py-0.5 type-small', row().secret ? 'bg-warning/15 text-warning' : 'bg-selected text-muted']}
                                        aria-label={`Type: ${row().secret ? 'Secret' : 'Default'}. Click to change`}
                                        onClick={() => change(index, {secret: !row().secret})}
                                    >
                                        {row().secret ? 'Secret' : 'Default'}
                                    </button>
                                </td>
                            </Show>
                            <td>
                                <button
                                    type="button"
                                    class="focus-ring rounded-sm px-1 text-faint opacity-0 group-hover:opacity-100 hover:bg-selected hover:text-foreground focus-visible:opacity-100"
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
        <div>
            <Button variant="link" class="type-small" onClick={() => props.onChange([...props.rows, {...BLANK}])}><Glyph path={PLUS}/>Add variable</Button>
        </div>
        </>
    );
}
