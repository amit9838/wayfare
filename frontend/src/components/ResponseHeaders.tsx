import {For} from "solid-js";
import type {Header} from "../../bindings/wayfare/internal/engine";
import {Menu} from "../menus";

const heading = 'h-7 border-b border-border px-2 text-left type-label text-muted';
const cell = 'px-2 py-1 align-top break-all select-text';

export function ResponseHeaders(props: {headers: Header[]}) {
    return (
        <table class="w-full table-fixed border-collapse">
            <thead>
                <tr>
                    <th class={[heading, 'w-2/5']}>Key</th>
                    <th class={heading}>Value</th>
                </tr>
            </thead>
            <tbody>
                <For each={props.headers}>
                    {(header) => (
                        <tr class="h-[30px] border-b border-border type-code last:border-b-0">
                            <td class={cell} data-menu={Menu.Text}>{header.key}</td>
                            <td class={cell} data-menu={Menu.Text}>{header.value}</td>
                        </tr>
                    )}
                </For>
            </tbody>
        </table>
    );
}
