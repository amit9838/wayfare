// What each right-click menu offers. An element picks one with data-menu (and
// data-target); text fields get theirs without asking.
import {EditorView} from "@codemirror/view";
import {Clipboard} from "@wailsio/runtime";
import {openContextMenu, SEPARATOR, type MenuItem} from "./design-system";
import {shortcut} from "./lib/platform";
import {isFolder, type Node} from "./lib/tree";
import {collections} from "./sample";
import {active, close, closeOthers, duplicate, openNew, state} from "./store";

/** The menus an element can ask for with data-menu. */
export enum Menu {
    Text = 'text',
    Response = 'response',
    Tab = 'tab',
    Request = 'request',
    Editor = 'editor',
}

type Field = HTMLInputElement | HTMLTextAreaElement;

/** Cut, copy, paste and select all, for anything that holds editable text. */
function editMenu(of: {
    selected: string;
    empty: boolean;
    secret?: boolean;
    readOnly?: boolean;
    replace: (text: string) => void;
    selectAll: () => void;
}): MenuItem[] {
    const {selected, secret, readOnly, replace} = of;
    return [
        {label: 'Cut', shortcut: shortcut('X'), disabled: !selected || secret || readOnly, run: () => Clipboard.SetText(selected).then(() => replace(''))},
        {label: 'Copy', shortcut: shortcut('C'), disabled: !selected || secret, run: () => Clipboard.SetText(selected)},
        {label: 'Paste', shortcut: shortcut('V'), disabled: readOnly, run: () => Clipboard.Text().then((text) => { if (text) replace(text); })},
        SEPARATOR,
        {label: 'Select All', shortcut: shortcut('A'), disabled: of.empty, run: of.selectAll},
    ];
}

function fieldMenu(field: Field): MenuItem[] {
    // Taken now: the menu takes the focus.
    const start = field.selectionStart ?? 0;
    const end = field.selectionEnd ?? 0;
    return editMenu({
        selected: field.value.slice(start, end),
        empty: !field.value,
        secret: field.type === 'password',
        readOnly: field.readOnly,
        // execCommand keeps the field's undo history and fires its input event.
        replace: (text) => {
            field.focus();
            field.setSelectionRange(start, end);
            document.execCommand(text ? 'insertText' : 'delete', false, text);
        },
        selectAll: () => { field.focus(); field.select(); },
    });
}

function editorMenu(element: HTMLElement): MenuItem[] {
    const view = EditorView.findFromDOM(element);
    if (!view) return [];
    const {from, to} = view.state.selection.main;
    return editMenu({
        selected: view.state.sliceDoc(from, to),
        empty: !view.state.doc.length,
        replace: (text) => {
            view.focus();
            view.dispatch(view.state.replaceSelection(text));
        },
        selectAll: () => {
            view.focus();
            view.dispatch({selection: {anchor: 0, head: view.state.doc.length}});
        },
    });
}

function findRequest(nodes: Node[], file: string): Extract<Node, {file: string}> | undefined {
    for (const node of nodes) {
        const found = isFolder(node) ? findRequest(node.items, file) : node.file === file ? node : undefined;
        if (found) return found;
    }
    return undefined;
}

const menus: Record<Menu, (element: HTMLElement, target: string) => MenuItem[]> = {
    // Text that can be selected: copy the selection, or else all of it.
    [Menu.Text]: (element) => {
        const text = getSelection()?.toString() || element.textContent || '';
        return [{label: 'Copy', shortcut: shortcut('C'), run: () => Clipboard.SetText(text)}];
    },
    [Menu.Response]: (element) => {
        // asked of the editor, which also knows what is scrolled out of the page
        const view = EditorView.findFromDOM(element);
        const range = view?.state.selection.main;
        const selected = view && range ? view.state.sliceDoc(range.from, range.to) : '';
        const response = active().response;
        const body = response?.body ?? '';
        return [
            {label: 'Copy', shortcut: shortcut('C'), disabled: !selected, run: () => Clipboard.SetText(selected)},
            {label: response?.truncated ? 'Copy Shown Body' : 'Copy Whole Body', run: () => Clipboard.SetText(body)},
        ];
    },
    [Menu.Tab]: (_, target) => {
        const id = Number(target);
        return [
            {label: 'New Tab', run: () => openNew()},
            SEPARATOR,
            {label: 'Duplicate Tab', run: () => duplicate(id)},
            {label: 'Close Tab', run: () => close(id)},
            {label: 'Close Other Tabs', disabled: state.open.length < 2, run: () => closeOthers(id)},
        ];
    },
    [Menu.Editor]: editorMenu,
    [Menu.Request]: (_, file) => [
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
        const items = field ? fieldMenu(field) : owner && menus[owner.dataset.menu as Menu]?.(owner, owner.dataset.target ?? '');
        if (!items) return;

        // The keyboard's menu key gives no position: open at the element.
        const at = e.clientX || e.clientY ? {x: e.clientX, y: e.clientY} : {x: target.getBoundingClientRect().left, y: target.getBoundingClientRect().bottom};
        openContextMenu(at.x, at.y, items);
    });
}
