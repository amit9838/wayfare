// The runner pages share one layout and one kind of table. The sizes are those
// under "Layout" in DESIGN.md.

/** A page's body, at least 360px tall; below that the page scrolls. */
export const PAGE_BODY = 'flex min-h-[360px] flex-1 gap-2';

/** Its main column, which keeps 340px; narrower, the panel goes under it. */
export const MAIN_COLUMN = 'min-h-0 min-w-[340px]';

/** A table of steps or runs. Its cells draw the lines, so that a heading can stick. */
export const TABLE = 'w-full table-fixed border-separate border-spacing-0';

/** A column's heading. */
export const HEADING = 'h-8 border-b border-border px-3 text-left type-label text-muted';

/** A heading that stays in view over a table that scrolls. */
export const STICKY_HEADING = `sticky top-0 z-10 bg-surface ${HEADING}`;

/** A cell, ruled under all but the last row; each table gives its row height. */
export const CELL = 'border-b border-border px-3 group-last:border-b-0';
