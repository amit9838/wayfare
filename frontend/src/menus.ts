// What each right-click menu offers. An element picks one with data-menu (and
// data-target); text fields get theirs without asking.
import {Clipboard} from "@wailsio/runtime";
import {openContextMenu, type MenuItem} from "./design-system";
import {isMac} from "./lib/platform";
import {isFolder, type Node} from "./lib/tree";
import {collections} from "./sample";
import {active, close, closeOthers, duplicate, openNew, state} from "./store";

const key = (letter: string) => (isMac ? `⌘ ${letter}` : `Ctrl ${letter}`);

type Field = HTMLInputElement | HTMLTextAreaElement;

function fieldMenu(field: Field): MenuItem[] {
    // Taken now: the menu takes the focus.
    const start = field.selectionStart ?? 0;
    const end = field.selectionEnd ?? 0;
    const selected = field.value.slice(start, end);
    const secret = field.type === 'password';
    // execCommand keeps the field's undo history and fires its input event.
    const edit = (command: 'delete' | 'insertText', text?: string) => {
        field.focus();
        field.setSelectionRange(start, end);
        document.execCommand(command, false, text);
    };
    return [
        {label: 'Cut', shortcut: key('X'), disabled: !selected || secret || field.readOnly, run: () => Clipboard.SetText(selected).then(() => edit('delete'))},
        {label: 'Copy', shortcut: key('C'), disabled: !selected || secret, run: () => Clipboard.SetText(selected)},
        {label: 'Paste', shortcut: key('V'), disabled: field.readOnly, run: () => Clipboard.Text().then((text) => { if (text) edit('insertText', text); })},
        'separator',
        {label: 'Select All', shortcut: key('A'), disabled: !field.value, run: () => { field.focus(); field.select(); }},
    ];
}

function findRequest(nodes: Node[], file: string): Extract<Node, {file: string}> | undefined {
    for (const node of nodes) {
        const found = isFolder(node) ? findRequest(node.items, file) : node.file === file ? node : undefined;
        if (found) return found;
    }
    return undefined;
}

const menus: Record<string, (element: HTMLElement, target: string) => MenuItem[]> = {
    // Text that can be selected: copy the selection, or else all of it.
    text: (element) => {
        const text = getSelection()?.toString() || element.textContent || '';
        return [{label: 'Copy', shortcut: key('C'), run: () => Clipboard.SetText(text)}];
    },
    response: () => {
        const selected = getSelection()?.toString() ?? '';
        const body = active().response?.body ?? '';
        return [
            {label: 'Copy', shortcut: key('C'), disabled: !selected, run: () => Clipboard.SetText(selected)},
            {label: 'Copy Whole Body', run: () => Clipboard.SetText(body)},
        ];
    },
    tab: (_, target) => {
        const id = Number(target);
        return [
            {label: 'New Tab', run: () => openNew()},
            'separator',
            {label: 'Duplicate Tab', run: () => duplicate(id)},
            {label: 'Close Tab', run: () => close(id)},
            {label: 'Close Other Tabs', disabled: state.open.length < 2, run: () => closeOthers(id)},
        ];
    },
    request: (_, file) => [
        {label: 'Open', run: () => openNew(findRequest(collections, file))},
        {label: 'Copy File Path', run: () => Clipboard.SetText(file)},
    ],
};

const textField = 'input:is([type="text"], [type="search"], [type="password"], :not([type])), textarea';

/** Replace the webview's context menu with the app's. */
export function listenForMenus() {
    document.addEventListener('contextmenu', (e) => {
        // While developing, Shift + right-click still reaches Inspect Element.
        if (import.meta.env.DEV && e.shiftKey) return;
        e.preventDefault();

        const target = e.target as Element;
        // A modal draws above everything, so a menu would open behind it.
        if (target.closest('dialog, [role="menu"]')) return;

        const field = target.closest<Field>(textField);
        const owner = target.closest<HTMLElement>('[data-menu]');
        const items = field ? fieldMenu(field) : owner && menus[owner.dataset.menu!]?.(owner, owner.dataset.target ?? '');
        if (!items) return;

        // The keyboard's menu key gives no position: open at the element.
        const at = e.clientX || e.clientY ? {x: e.clientX, y: e.clientY} : {x: target.getBoundingClientRect().left, y: target.getBoundingClientRect().bottom};
        openContextMenu(at.x, at.y, items);
    });
}
