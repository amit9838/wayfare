import {For} from "solid-js";
import type {Header} from "../../bindings/wayfare/internal/engine";
import {Menu} from "../menus";

const heading = 'h-7 border-b border-border px-2 text-left type-label text-muted';
// The stripe is on the cells: a row cannot have rounded corners.
const cell = 'px-2 py-1 align-top break-all text-muted select-text group-even:bg-surface/70 first:rounded-l-sm last:rounded-r-sm';

export function ResponseHeaders(props: {headers: Header[]}) {
    return (
        <table class="w-full table-fixed border-separate border-spacing-0">
            <thead>
                <tr>
                    <th class={[heading, 'w-2/5']}>Key</th>
                    <th class={heading}>Value</th>
                </tr>
            </thead>
            <tbody>
                <For each={props.headers}>
                    {(header) => (
                        <tr class="group h-[30px] type-code">
                            <td class={cell} data-menu={Menu.Text}>{header.key}</td>
                            <td class={cell} data-menu={Menu.Text}>{header.value}</td>
                        </tr>
                    )}
                </For>
            </tbody>
        </table>
    );
}
