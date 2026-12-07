export type Row = {
    on: boolean;
    key: string;
    value: string;
    description?: string;
    /** The value is the path of a file. Form-data only. */
    isFile?: boolean;
};

export const blankRow = (): Row => ({on: false, key: '', value: ''});

export const isBlank = (row: Row) => !row.key && !row.value && !row.description;

/** A table always ends with one blank row to type into. */
export const withBlank = (rows: Row[]): Row[] =>
    rows.length && isBlank(rows[rows.length - 1]) ? rows : [...rows, blankRow()];

export const countRows = (rows: Row[]) => String(rows.filter((r) => r.on && r.key).length || '');

/** The last part of a path, with either kind of slash. */
export const fileName = (path: string) => path.split(/[\\/]/).pop() ?? path;
