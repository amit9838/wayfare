import {createContext, omit, useContext} from "solid-js";
import type {JSX} from "@solidjs/web";

/**
 * The three designs a table comes in (DESIGN.md, "Tables"):
 * - closed: edited, such as Params. A border round it, a tinted heading, a line between rows.
 * - striped: only read, short, such as a response's headers. Every second row tinted, no lines.
 * - lined: only read, long, such as a run's steps. A line between rows; its heading can stick.
 */
export type TableVariant = 'closed' | 'striped' | 'lined';

// Each part of a table takes its look from the table it is in.
const Variant = createContext<TableVariant>();

// only a closed table has a frame
const FRAME = 'overflow-hidden rounded-md border border-border';
// A table whose lines or tints are on its cells keeps them apart (border-separate):
// a sticky heading keeps its line only there, and a row cannot have rounded corners.
const tables: Record<TableVariant, string> = {
    closed: 'w-full table-fixed border-collapse',
    striped: 'w-full table-fixed border-separate border-spacing-0',
    lined: 'w-full table-fixed border-separate border-spacing-0',
};
const headings: Record<TableVariant, string> = {
    closed: 'h-7 bg-surface px-2',
    striped: 'h-7 px-2',
    lined: 'h-8 px-3',
};
const rows: Record<TableVariant, string> = {
    closed: 'h-[30px] border-b border-border last:border-b-0',
    striped: '',
    lined: '',
};
const cells: Record<TableVariant, string> = {
    // what is edited fills the cell
    closed: '',
    striped: 'px-2 py-1 align-top group-even:bg-surface/70 first:rounded-l-sm last:rounded-r-sm',
    // ruled under every row but the last; each table gives its row height
    lined: 'border-b border-border px-3 group-last:border-b-0',
};

/** A table in one of its three designs. Column widths go on its headings' `class`. */
export function Table(props: {variant: TableVariant; children: JSX.Element}) {
    const table = () => (
        <table class={tables[props.variant]}>{props.children}</table>
    );
    return (
        <Variant value={props.variant}>
            {props.variant === 'closed' ? <div class={FRAME}>{table()}</div> : table()}
        </Variant>
    );
}

/** A column's heading. `sticky` keeps it in view over a lined table that scrolls. */
export function TableHeading(props: JSX.ThHTMLAttributes<HTMLTableCellElement> & {sticky?: boolean}) {
    const variant = useContext(Variant);
    const rest = omit(props, 'sticky', 'class');
    return (
        <th
            {...rest}
            class={[
                'border-b border-border text-left type-label text-muted',
                headings[variant],
                {'sticky top-0 z-10 bg-surface': props.sticky},
                props.class,
            ]}
        />
    );
}

/** A row of the table's body. Its cells see it as their `group`. */
export function TableRow(props: JSX.HTMLAttributes<HTMLTableRowElement>) {
    const variant = useContext(Variant);
    const rest = omit(props, 'class');
    return <tr {...rest} class={['group', rows[variant], props.class]}/>;
}

/** A cell of the table's body. */
export function TableCell(props: JSX.TdHTMLAttributes<HTMLTableCellElement>) {
    const variant = useContext(Variant);
    const rest = omit(props, 'class');
    return <td {...rest} class={[cells[variant], props.class]}/>;
}

/** The cell that names its row, such as a request's name: a cell to see, a heading to a screen reader. */
export function TableRowHeading(props: JSX.ThHTMLAttributes<HTMLTableCellElement>) {
    const variant = useContext(Variant);
    const rest = omit(props, 'class');
    return <th scope="row" {...rest} class={['text-left font-normal', cells[variant], props.class]}/>;
}
