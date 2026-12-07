export type Row = { on: boolean; key: string; value: string; description?: string };

type Options = { noun: string; descriptions?: boolean; onChange?: () => void };

/** Editable key/value table. The last row is a blank one; typing in it adds another. */
export function renderKeyValue(host: HTMLElement, rows: Row[], {noun, descriptions, onChange}: Options) {
    const table = document.createElement('table');
    table.className = 'kv';
    const heads = ['', 'Key', 'Value', ...(descriptions ? ['Description'] : []), ''];
    const head = table.createTHead().insertRow();
    heads.forEach((text) => {
        const th = document.createElement('th');
        th.textContent = text;
        head.append(th);
    });
    const body = table.createTBody();
    const blank = (): Row => ({on: false, key: '', value: ''});
    const isBlank = (r: Row) => !r.key && !r.value && !r.description;

    const addRow = (row: Row) => {
        const tr = body.insertRow();
        const on = document.createElement('input');
        on.type = 'checkbox';
        on.checked = row.on;
        on.setAttribute('aria-label', `Include ${noun}`);
        on.addEventListener('change', () => { row.on = on.checked; onChange?.(); });
        tr.insertCell().append(on);

        const fields = ['key', 'value', ...(descriptions ? ['description' as const] : [])] as const;
        for (const field of fields) {
            const input = document.createElement('input');
            input.type = 'text';
            input.className = field === 'description' ? 'input prose' : 'input';
            input.value = row[field] ?? '';
            input.spellcheck = false;
            input.setAttribute('aria-label', `${noun} ${field}`);
            if (isBlank(row) && field !== 'description') input.placeholder = field === 'key' ? 'Key' : 'Value';
            input.addEventListener('input', () => {
                row[field] = input.value;
                if (row === rows[rows.length - 1]) {
                    row.on = on.checked = true;
                    const next = blank();
                    rows.push(next);
                    addRow(next);
                }
                onChange?.();
            });
            tr.insertCell().append(input);
        }

        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'close';
        remove.textContent = '×';
        remove.setAttribute('aria-label', `Remove ${noun}`);
        remove.addEventListener('click', () => {
            if (row === rows[rows.length - 1]) return; // keep the blank row
            rows.splice(rows.indexOf(row), 1);
            tr.remove();
            onChange?.();
        });
        tr.insertCell().append(remove);
    };

    if (!rows.length || !isBlank(rows[rows.length - 1])) rows.push(blank());
    rows.forEach(addRow);
    host.replaceChildren(table);
}
