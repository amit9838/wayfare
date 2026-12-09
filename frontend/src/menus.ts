// What each right-click menu offers. An element picks one with data-menu (and
// data-target); text fields get theirs without asking.
import {EditorView} from "@codemirror/view";
import {Clipboard} from "@wailsio/runtime";
import {currentCollection, library} from "./collections";
import {openContextMenu, SEPARATOR, type MenuItem} from "./design-system";
import {openDialog} from "./dialogs";
import {deleteEntry, entries} from "./history";
import {shortcut} from "./lib/platform";
import {closeRunner, openRunner, runners} from "./runner";
import {active, askClose, askCloseOthers, askMove, askRename, copyCurl, copyEntryCurl, copySavedCurl, duplicate, exportCollection, importCollection, newInFolder, openEntry, openNew, openSaved, pasteCurl, save, saveEntry, state} from "./store";

/** The menus an element can ask for with data-menu. */
export enum Menu {
    Text = 'text',
    Response = 'response',
    Tab = 'tab',
    Request = 'request',
    Folder = 'folder',
    Editor = 'editor',
    History = 'history',
    Runner = 'runner',
}

/** The 24×24 stroke icons of the menu items, by what they do. */
export const MenuIcon = {
    cut: 'M6 3a3 3 0 1 0 0 6a3 3 0 1 0 0-6M6 15a3 3 0 1 0 0 6a3 3 0 1 0 0-6M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12',
    copy: 'M9 9h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1zM5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1',
    paste: 'M9 3h6v3H9zM9 4.5H6a1 1 0 0 0-1 1V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5.5a1 1 0 0 0-1-1h-3',
    selectAll: 'M5 3a2 2 0 0 0-2 2M19 3a2 2 0 0 1 2 2M21 19a2 2 0 0 1-2 2M5 21a2 2 0 0 1-2-2M9 3h1M9 21h1M14 3h1M14 21h1M3 9v1M21 9v1M3 14v1M21 14v1',
    newTab: 'M12 5v14M5 12h14',
    open: 'M14 3h7v7M21 3l-9 9M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5',
    save: 'M5 3h11l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM7 3v5h8M7 21v-7h10v7',
    rename: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z',
    move: 'M3 6a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1ZM10 13h6M13.5 10.5 16 13l-2.5 2.5',
    curl: 'm4 17 6-5-6-5M12 19h8',
    run: 'M7 4l13 8-13 8z',
    duplicate: 'M9 9h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1zM14 12v6M11 15h6M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1',
    close: 'M18 6 6 18M6 6l12 12',
    closeOthers: 'M3 5h18v14H3zM9 9l6 6M15 9l-6 6',
    path: 'M3 6a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1ZM8 13h8',
    newFolder: 'M3 6a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1ZM12 10v6M9 13h6',
    newCollection: 'M4 5v15M8 8v12M3 20h11M17 8v8M13 12h8',
    import: 'M12 3v12M7 10l5 5 5-5M5 21h14',
    export: 'M12 15V3M7 8l5-5 5 5M5 21h14',
    delete: 'M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1L5 6M10 11v6M14 11v6',
} as const;

/** A saved request's collection, and its folder or "" if it is in none. */
function placeOf(path: string) {
    const parts = path.split('/');
    return {collection: parts[0], folder: parts.length > 2 ? parts[1] : ''};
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
        {label: 'Cut', icon: MenuIcon.cut, shortcut: shortcut('X'), disabled: !selected || secret || readOnly, run: () => Clipboard.SetText(selected).then(() => replace(''))},
        {label: 'Copy', icon: MenuIcon.copy, shortcut: shortcut('C'), disabled: !selected || secret, run: () => Clipboard.SetText(selected)},
        {label: 'Paste', icon: MenuIcon.paste, shortcut: shortcut('V'), disabled: readOnly, run: () => Clipboard.Text().then((text) => { if (text) replace(text); })},
        SEPARATOR,
        {label: 'Select All', icon: MenuIcon.selectAll, shortcut: shortcut('A'), disabled: of.empty, run: of.selectAll},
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
            // the menu's Paste raises no paste event for the URL field to see
            if (field.dataset.takesCurl !== undefined && pasteCurl(text)) return;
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

const menus: Record<Menu, (element: HTMLElement, target: string) => MenuItem[]> = {
    // Text that can be selected: copy the selection, or else all of it.
    [Menu.Text]: (element) => {
        const text = getSelection()?.toString() || element.textContent || '';
        return [{label: 'Copy', icon: MenuIcon.copy, shortcut: shortcut('C'), run: () => Clipboard.SetText(text)}];
    },
    [Menu.Response]: (element) => {
        // asked of the editor, which also knows what is scrolled out of the page
        const view = EditorView.findFromDOM(element);
        const range = view?.state.selection.main;
        const selected = view && range ? view.state.sliceDoc(range.from, range.to) : '';
        const response = active().response;
        const body = response?.body ?? '';
        return [
            {label: 'Copy', icon: MenuIcon.copy, shortcut: shortcut('C'), disabled: !selected, run: () => Clipboard.SetText(selected)},
            {label: response?.truncated ? 'Copy Shown Body' : 'Copy Whole Body', icon: MenuIcon.copy, run: () => Clipboard.SetText(body)},
        ];
    },
    [Menu.Tab]: (_, target) => {
        const id = Number(target);
        const request = state.open.find((r) => r.id === id);
        const path = request?.path;
        return [
            {label: 'New Tab', icon: MenuIcon.newTab, shortcut: shortcut('T'), run: () => openNew()},
            SEPARATOR,
            {label: 'Save', icon: MenuIcon.save, shortcut: shortcut('S'), run: () => save(id)},
            {label: 'Rename…', icon: MenuIcon.rename, shortcut: 'F2', run: () => askRename(id)},
            {label: 'Move to…', icon: MenuIcon.move, disabled: !path, run: () => askMove(path!)},
            {label: 'Copy as cURL', icon: MenuIcon.curl, disabled: !request?.url.trim(), run: () => copyCurl(request!)},
            // the tab's folder, or its collection if it is in none
            {label: path && placeOf(path).folder ? 'Run Folder' : 'Run Collection', icon: MenuIcon.run, disabled: !path, run: () => openRunner(placeOf(path!).collection, placeOf(path!).folder)},
            SEPARATOR,
            {label: 'Duplicate Tab', icon: MenuIcon.duplicate, run: () => duplicate(id)},
            {label: 'Close Tab', icon: MenuIcon.close, shortcut: shortcut('W'), run: () => askClose(id)},
            {label: 'Close Other Tabs', icon: MenuIcon.closeOthers, disabled: state.open.length < 2, run: () => askCloseOthers(id)},
        ];
    },
    [Menu.Editor]: editorMenu,
    [Menu.Folder]: (element, path) => {
        const name = path.slice(path.lastIndexOf('/') + 1);
        return [
            // a closed folder opens, to show what was added
            {label: 'New Request', icon: MenuIcon.newTab, run: () => newInFolder(path).then(() => { element.closest('details')!.open = true; })},
            {label: 'Run Folder', icon: MenuIcon.run, run: () => openRunner(path.slice(0, path.indexOf('/')), name)},
            SEPARATOR,
            {label: 'Rename…', icon: MenuIcon.rename, shortcut: 'F2', run: () => openDialog({kind: 'renameFolder', path, name})},
            {label: 'Copy Folder Path', icon: MenuIcon.path, run: () => Clipboard.SetText(`${library().dir}/${path}`)},
            SEPARATOR,
            {label: 'Delete…', icon: MenuIcon.delete, danger: true, run: () => openDialog({kind: 'deleteFolder', path, name})},
        ];
    },
    [Menu.Runner]: (_, target) => {
        const runner = runners.open.find((r) => r.id === Number(target));
        if (!runner) return [];
        return [
            {label: 'New Tab', icon: MenuIcon.newTab, shortcut: shortcut('T'), run: () => openNew()},
            SEPARATOR,
            {label: 'Close Tab', icon: MenuIcon.close, shortcut: shortcut('W'), run: () => closeRunner(runner.id)},
        ];
    },
    [Menu.History]: (_, target) => {
        const entry = entries().find((e) => e.id === Number(target));
        if (!entry) return [];
        return [
            {label: 'Open', icon: MenuIcon.open, run: () => openEntry(entry)},
            {label: 'Save to Collection…', icon: MenuIcon.save, run: () => saveEntry(entry)},
            {label: 'Copy as cURL', icon: MenuIcon.curl, disabled: !entry.request.url.trim(), run: () => copyEntryCurl(entry)},
            SEPARATOR,
            {label: 'Delete', icon: MenuIcon.delete, danger: true, run: () => deleteEntry(entry.id)},
        ];
    },
    [Menu.Request]: (_, path) => {
        const saved = library().requests?.find((r) => r.path === path);
        if (!saved) return [];
        return [
            {label: 'Open', icon: MenuIcon.open, run: () => openSaved(saved)},
            {label: 'Rename…', icon: MenuIcon.rename, shortcut: 'F2', run: () => openDialog({kind: 'rename', path, name: saved.request.name})},
            {label: 'Move to…', icon: MenuIcon.move, shortcut: 'M', run: () => askMove(path)},
            {label: 'Copy File Path', icon: MenuIcon.path, run: () => Clipboard.SetText(`${library().dir}/${path}`)},
            {label: 'Copy as cURL', icon: MenuIcon.curl, disabled: !saved.request.url.trim(), run: () => copySavedCurl(saved)},
            SEPARATOR,
            {label: 'Delete…', icon: MenuIcon.delete, danger: true, run: () => openDialog({kind: 'delete', path, name: saved.request.name})},
        ];
    },
};

/** The menu of the button beside the collection's name, shown under it: first what acts on that collection. */
export function openLibraryMenu(button: HTMLElement) {
    const box = button.getBoundingClientRect();
    const name = currentCollection();
    openContextMenu(box.left, box.bottom + 4, [
        {heading: 'Collection'},
        {label: 'Rename', icon: MenuIcon.rename, disabled: !name, run: () => openDialog({kind: 'renameCollection', name})},
        {label: 'Run Collection', icon: MenuIcon.run, disabled: !name, run: () => openRunner(name)},
        {label: 'Export', icon: MenuIcon.export, disabled: !name, run: () => exportCollection(name)},
        {label: 'Delete', icon: MenuIcon.delete, danger: true, disabled: !name, run: () => openDialog({kind: 'deleteCollection', name})},
        SEPARATOR,
        {heading: 'Add'},
        {label: 'New Folder', icon: MenuIcon.newFolder, disabled: !name, run: () => openDialog({kind: 'newFolder', collection: name})},
        {label: 'New Collection', icon: MenuIcon.newCollection, run: () => openDialog({kind: 'newCollection'})},
        {label: 'Import', icon: MenuIcon.import, run: importCollection},
    ]);
}

/**
 * Open the menu of an element that has data-menu from a button of its own, such
 * as a row's ⋯, under the button.
 */
export function openMenuFrom(button: HTMLElement) {
    const owner = button.closest<HTMLElement>('[data-menu]');
    const items = owner && menus[owner.dataset.menu as Menu]?.(owner, owner.dataset.target ?? '');
    if (!items?.length) return;
    const box = button.getBoundingClientRect();
    openContextMenu(box.left, box.bottom + 4, items);
}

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
