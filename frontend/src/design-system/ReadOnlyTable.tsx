import {For, Show} from "solid-js";

const heading = 'h-7 border-b border-border px-2 text-left type-label text-muted';
// The stripe is on the cells: a row cannot have rounded corners.
const cell = 'px-2 py-1 align-top break-all text-muted select-text group-even:bg-surface/70 first:rounded-l-sm last:rounded-r-sm';

export type ReadOnlyRow = {
    name: string;
    value: string;
    /** A fainter line under the value. */
    note?: string;
};

/** Names and values that are only read. `menu` is the right-click menu of each. */
export function ReadOnlyTable(props: {headings: [string, string]; rows: ReadOnlyRow[]; menu: string}) {
    return (
        <table class="w-full table-fixed border-separate border-spacing-0">
            <thead>
                <tr>
                    <th class={[heading, 'w-2/5']}>{props.headings[0]}</th>
                    <th class={heading}>{props.headings[1]}</th>
                </tr>
            </thead>
            <tbody>
                <For each={props.rows}>
                    {(row) => (
                        <tr class="group h-[30px] type-code">
                            <td class={cell} data-menu={props.menu}>{row.name}</td>
                            <td class={cell}>
                                <div data-menu={props.menu}>{row.value}</div>
                                <Show when={row.note}>
                                    <div class="type-small text-faint" data-menu={props.menu}>{row.note}</div>
                                </Show>
                            </td>
                        </tr>
                    )}
                </For>
            </tbody>
        </table>
    );
}
