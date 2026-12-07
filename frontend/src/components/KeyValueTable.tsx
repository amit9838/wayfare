import {For, Show} from "solid-js";
import {isBlank, type Row} from "../lib/rows";
import {removeRow, setCell, toggleRow} from "../store";

const cellInput = 'focus-ring h-[30px] w-full rounded-md px-2 placeholder:text-faint';

export function KeyValueTable(props: {table: 'params' | 'headers'; rows: Row[]; noun: string; descriptions?: boolean}) {
    const heading = 'h-8 border-b border-border px-2 text-left type-label text-muted';
    return (
        <table class="w-full table-fixed border-collapse">
            <thead>
                <tr>
                    <th class={[heading, 'w-10']}><span class="sr-only">Include</span></th>
                    <th class={heading}>Key</th>
                    <th class={heading}>Value</th>
                    <Show when={props.descriptions}><th class={heading}>Description</th></Show>
                    <th class={[heading, 'w-6']}><span class="sr-only">Remove</span></th>
                </tr>
            </thead>
            <tbody>
                {/* keyed by position: editing the URL replaces the row objects */}
                <For each={props.rows} keyed={false}>
                    {(row, index) => (
                        <tr class="group h-[37px] border-b border-border last:border-b-0">
                            <td class="text-center">
                                <input
                                    type="checkbox"
                                    class="focus-ring accent-accent"
                                    aria-label={`Include ${props.noun}`}
                                    checked={row().on}
                                    onChange={(e) => toggleRow(props.table, index, e.currentTarget.checked)}
                                />
                            </td>
                            <For each={props.descriptions ? (['key', 'value', 'description'] as const) : (['key', 'value'] as const)}>
                                {(field) => (
                                    <td>
                                        <input
                                            type="text"
                                            class={[cellInput, field === 'description' ? 'text-muted' : 'type-code']}
                                            aria-label={`${props.noun} ${field}`}
                                            autocomplete="off"
                                            spellcheck="false"
                                            placeholder={isBlank(row()) && field !== 'description' ? (field === 'key' ? 'Key' : 'Value') : ''}
                                            value={row()[field] ?? ''}
                                            onInput={(e) => setCell(props.table, index, field, e.currentTarget.value)}
                                        />
                                    </td>
                                )}
                            </For>
                            <td>
                                <button
                                    type="button"
                                    class={['focus-ring rounded-sm px-1 text-faint opacity-0 group-hover:opacity-100 hover:bg-selected hover:text-foreground focus-visible:opacity-100', {invisible: index === props.rows.length - 1}]}
                                    aria-label={`Remove ${props.noun}`}
                                    onClick={() => removeRow(props.table, index)}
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
