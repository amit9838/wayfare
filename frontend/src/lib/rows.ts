export type Row = {on: boolean; key: string; value: string; description?: string};

export const blankRow = (): Row => ({on: false, key: '', value: ''});

export const isBlank = (row: Row) => !row.key && !row.value && !row.description;

/** A table always ends with one blank row to type into. */
export const withBlank = (rows: Row[]): Row[] =>
    rows.length && isBlank(rows[rows.length - 1]) ? rows : [...rows, blankRow()];

export const countRows = (rows: Row[]) => String(rows.filter((r) => r.on && r.key).length || '');
