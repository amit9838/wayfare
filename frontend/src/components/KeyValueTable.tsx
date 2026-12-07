import {For, Show} from "solid-js";
import {Checkbox} from "../design-system";
import {fileName, isBlank, type Row} from "../lib/rows";
import {chooseRowFile, clearRowFile, removeRow, setCell, toggleRow, type Table} from "../store";

const cellInput = 'focus-field h-[26px] w-full rounded-md px-2 placeholder:text-faint';

const rowButton = 'focus-ring rounded-sm px-1 hover:bg-selected hover:text-foreground';

export function KeyValueTable(props: {table: Table; rows: Row[]; noun: string; descriptions?: boolean; files?: boolean}) {
    const heading = 'h-7 border-b border-border px-2 text-left type-label text-muted';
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
                        <tr class="group h-[30px] border-b border-border last:border-b-0">
                            <td class="text-center">
                                <Checkbox
                                    aria-label={`Include ${props.noun}`}
                                    checked={row().on}
                                    onChange={(e) => toggleRow(props.table, index, e.currentTarget.checked)}
                                />
                            </td>
                            <For each={props.descriptions ? (['key', 'value', 'description'] as const) : (['key', 'value'] as const)}>
                                {(field) => (
                                    <td>
                                        <div class="flex items-center gap-1">
                                            <Show
                                                when={field === 'value' && row().isFile}
                                                fallback={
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
                                                }
                                            >
                                                <button
                                                    type="button"
                                                    class={[rowButton, 'h-[26px] min-w-0 flex-1 truncate px-2 text-left type-code']}
                                                    title={row().value}
                                                    aria-label={`Change file: ${row().value}`}
                                                    onClick={() => chooseRowFile(index)}
                                                >
                                                    {fileName(row().value)}
                                                </button>
                                            </Show>
                                            <Show when={props.files && field === 'value'}>
                                                <button
                                                    type="button"
                                                    class={[rowButton, 'flex-none py-1', row().isFile ? 'text-accent' : 'text-faint']}
                                                    aria-label="Send a file"
                                                    aria-pressed={row().isFile ? 'true' : 'false'}
                                                    title={row().isFile ? 'Send text instead' : 'Send a file'}
                                                    onClick={() => (row().isFile ? clearRowFile(index) : chooseRowFile(index))}
                                                >
                                                    <svg class="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                                        <path d="m21.4 11-9.2 9.2a6 6 0 0 1-8.500-8.500l9.200-9.200a4 4 0 0 1 5.700 5.700l-9.200 9.200a2 2 0 0 1-2.800-2.800l8.500-8.500"/>
                                                    </svg>
                                                </button>
                                            </Show>
                                        </div>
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
