import {For, Show} from "solid-js";
import {Button} from "./Button";
import {Icon, IconName} from "./Icon";
import {StatusIcon} from "./StatusIcon";
import {Table, TableCell, TableHeading, TableRow} from "./Table";

const cell = 'break-all text-muted select-text';

type ReadOnlyRow = {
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
        <Table variant="striped">
            <thead>
                <tr>
                    <TableHeading class="w-2/5">{props.headings[0]}</TableHeading>
                    <TableHeading>{props.headings[1]}</TableHeading>
                    <Show when={props.onRemove}>
                        <TableHeading class="w-10"><span class="sr-only">Remove</span></TableHeading>
                    </Show>
                </tr>
            </thead>
            <tbody>
                <For each={props.rows}>
                    {(row) => (
                        <TableRow class="h-[30px] type-code">
                            <TableCell class={cell} data-menu={props.menu}>{row.name}</TableCell>
                            <TableCell class={cell}>
                                <div class="flex items-center gap-1.5" data-menu={props.menu}>
                                    <Show when={row.status}>{(status) => <StatusIcon variant={status()}/>}</Show>
                                    <span>{row.value}</span>
                                </div>
                                <Show when={row.note}>
                                    <div class="type-small text-faint" data-menu={props.menu}>{row.note}</div>
                                </Show>
                            </TableCell>
                            <Show when={props.onRemove}>
                                <TableCell class={cell}>
                                    <Button variant="ghost" size="icon" class="-my-0.5" aria-label={`Remove ${row.name}`} title="Remove" onClick={() => props.onRemove?.(row)}>
                                        <Icon name={IconName.Close} size="sm"/>
                                    </Button>
                                </TableCell>
                            </Show>
                        </TableRow>
                    )}
                </For>
            </tbody>
        </Table>
    );
}
