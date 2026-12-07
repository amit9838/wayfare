// Behaviour the component guidelines call for beyond CSS.

/** Arrow-key, Home and End navigation for every role="tablist". */
export function enableTabs(root: ParentNode = document) {
    root.querySelectorAll<HTMLElement>('[role="tablist"]').forEach((list) => {
        const tabs = Array.from(list.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
        const select = (tab: HTMLButtonElement) => tabs.forEach((t) => {
            t.setAttribute('aria-selected', String(t === tab));
            t.tabIndex = t === tab ? 0 : -1;
            const panel = document.getElementById(t.getAttribute('aria-controls') ?? '');
            if (panel) panel.hidden = t !== tab;
        });
        tabs.forEach((tab, i) => {
            tab.addEventListener('click', () => select(tab));
            tab.addEventListener('keydown', (e) => {
                const next = {ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1}[e.key];
                if (next === undefined) return;
                e.preventDefault();
                const target = tabs[(next + tabs.length) % tabs.length];
                select(target);
                target.focus();
            });
        });
        select(tabs.find((t) => t.getAttribute('aria-selected') === 'true') ?? tabs[0]);
    });
}

/** The method select takes the colour of the chosen method. */
export function enableMethodSelects(root: ParentNode = document) {
    root.querySelectorAll<HTMLSelectElement>('select.select-method').forEach((el) => {
        const sync = () => { el.dataset.method = el.value; };
        el.addEventListener('change', sync);
        sync();
    });
}
