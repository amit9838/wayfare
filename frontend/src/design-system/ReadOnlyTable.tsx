import {For, Show} from "solid-js";
import {Button} from "./Button";

const heading = 'h-7 border-b border-border px-2 text-left type-label text-muted';
// The stripe is on the cells: a row cannot have rounded corners.
const cell = 'px-2 py-1 align-top break-all text-muted select-text group-even:bg-surface/70 first:rounded-l-sm last:rounded-r-sm';

export type ReadOnlyRow = {
    name: string;
    value: string;
    /** A green check or a red cross before the value, which still says the same in words. */
    status?: 'success' | 'danger';
    /** A fainter line under the value. */
    note?: string;
};

/**
 * Names and values that are only read. `menu` is the right-click menu of each.
 * With `onRemove`, every row ends in a button that removes it.
 */
export function ReadOnlyTable(props: {headings: [string, string]; rows: ReadOnlyRow[]; menu: string; onRemove?: (row: ReadOnlyRow) => void}) {
    return (
        <table class="w-full table-fixed border-separate border-spacing-0">
            <thead>
                <tr>
                    <th class={[heading, 'w-2/5']}>{props.headings[0]}</th>
                    <th class={heading}>{props.headings[1]}</th>
                    <Show when={props.onRemove}>
                        <th class={[heading, 'w-10']}><span class="sr-only">Remove</span></th>
                    </Show>
                </tr>
            </thead>
            <tbody>
                <For each={props.rows}>
                    {(row) => (
                        <tr class="group h-[30px] type-code">
                            <td class={cell} data-menu={props.menu}>{row.name}</td>
                            <td class={cell}>
                                <div class="flex items-start gap-1.5" data-menu={props.menu}>
                                    <Show when={row.status}>
                                        {(status) => (
                                            <svg
                                                class={['mt-0.5 size-3.5 flex-none', status() === 'success' ? 'text-success' : 'text-danger']}
                                                viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
                                            >
                                                <path d={status() === 'success' ? 'M20 6 9 17l-5-5' : 'M18 6 6 18M6 6l12 12'}/>
                                            </svg>
                                        )}
                                    </Show>
                                    <span>{row.value}</span>
                                </div>
                                <Show when={row.note}>
                                    <div class="type-small text-faint" data-menu={props.menu}>{row.note}</div>
                                </Show>
                            </td>
                            <Show when={props.onRemove}>
                                <td class={cell}>
                                    <Button variant="ghost" size="icon" class="-my-0.5" aria-label={`Remove ${row.name}`} title="Remove" onClick={() => props.onRemove?.(row)}>
                                        <svg class="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
                                            <path d="M18 6 6 18M6 6l12 12"/>
                                        </svg>
                                    </Button>
                                </td>
                            </Show>
                        </tr>
                    )}
                </For>
            </tbody>
        </table>
    );
}
