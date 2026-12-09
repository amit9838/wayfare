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
        const request = state.open.find((r) => r.id === id);
        const path = request?.path;
        return [
            {label: 'New Tab', shortcut: shortcut('T'), run: () => openNew()},
            SEPARATOR,
            {label: 'Save', shortcut: shortcut('S'), run: () => save(id)},
            {label: 'Rename…', shortcut: 'F2', run: () => askRename(id)},
            {label: 'Move to…', disabled: !path, run: () => askMove(path!)},
            {label: 'Copy as cURL', disabled: !request?.url.trim(), run: () => copyCurl(request!)},
            // the tab's folder, or its collection if it is in none
            {label: path && placeOf(path).folder ? 'Run Folder' : 'Run Collection', disabled: !path, run: () => openRunner(placeOf(path!).collection, placeOf(path!).folder)},
            SEPARATOR,
            {label: 'Duplicate Tab', run: () => duplicate(id)},
            {label: 'Close Tab', shortcut: shortcut('W'), run: () => askClose(id)},
            {label: 'Close Other Tabs', disabled: state.open.length < 2, run: () => askCloseOthers(id)},
        ];
    },
    [Menu.Editor]: editorMenu,
    [Menu.Folder]: (element, path) => {
        const name = path.slice(path.lastIndexOf('/') + 1);
        return [
            // a closed folder opens, to show what was added
            {label: 'New Request', run: () => newInFolder(path).then(() => { element.closest('details')!.open = true; })},
            {label: 'Run Folder', run: () => openRunner(path.slice(0, path.indexOf('/')), name)},
            SEPARATOR,
            {label: 'Rename…', shortcut: 'F2', run: () => openDialog({kind: 'renameFolder', path, name})},
            {label: 'Copy Folder Path', run: () => Clipboard.SetText(`${library().dir}/${path}`)},
            SEPARATOR,
            {label: 'Delete…', run: () => openDialog({kind: 'deleteFolder', path, name})},
        ];
    },
    [Menu.Runner]: (_, target) => {
        const runner = runners.open.find((r) => r.id === Number(target));
        if (!runner) return [];
        return [
            {label: 'New Tab', shortcut: shortcut('T'), run: () => openNew()},
            SEPARATOR,
            {label: 'Close Tab', shortcut: shortcut('W'), run: () => closeRunner(runner.id)},
        ];
    },
    [Menu.History]: (_, target) => {
        const entry = entries().find((e) => e.id === Number(target));
        if (!entry) return [];
        return [
            {label: 'Open', run: () => openEntry(entry)},
            {label: 'Save to Collection…', run: () => saveEntry(entry)},
            {label: 'Copy as cURL', disabled: !entry.request.url.trim(), run: () => copyEntryCurl(entry)},
            SEPARATOR,
            {label: 'Delete', run: () => deleteEntry(entry.id)},
        ];
    },
    [Menu.Request]: (_, path) => {
        const saved = library().requests?.find((r) => r.path === path);
        if (!saved) return [];
        return [
            {label: 'Open', run: () => openSaved(saved)},
            {label: 'Rename…', shortcut: 'F2', run: () => openDialog({kind: 'rename', path, name: saved.request.name})},
            {label: 'Move to…', shortcut: 'M', run: () => askMove(path)},
            {label: 'Copy File Path', run: () => Clipboard.SetText(`${library().dir}/${path}`)},
            {label: 'Copy as cURL', disabled: !saved.request.url.trim(), run: () => copySavedCurl(saved)},
            SEPARATOR,
            {label: 'Delete…', run: () => openDialog({kind: 'delete', path, name: saved.request.name})},
        ];
    },
};

/** The menu of the button beside the collection's name, shown under it: first what acts on that collection. */
export function openLibraryMenu(button: HTMLElement) {
    const box = button.getBoundingClientRect();
    const name = currentCollection();
    openContextMenu(box.left, box.bottom + 4, [
        {heading: 'Collection'},
        {label: 'Rename', disabled: !name, run: () => openDialog({kind: 'renameCollection', name})},
        {label: 'Run Collection', disabled: !name, run: () => openRunner(name)},
        {label: 'Export', disabled: !name, run: () => exportCollection(name)},
        {label: 'Delete', danger: true, disabled: !name, run: () => openDialog({kind: 'deleteCollection', name})},
        SEPARATOR,
        {heading: 'Add'},
        {label: 'New Folder', disabled: !name, run: () => openDialog({kind: 'newFolder', collection: name})},
        {label: 'New Collection', run: () => openDialog({kind: 'newCollection'})},
        {label: 'Import', run: importCollection},
    ]);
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
