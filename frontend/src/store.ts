import {CancelError, Clipboard, type CancellablePromise} from "@wailsio/runtime";
import {createEffect, createMemo, createRoot, createSignal, createStore, flush} from "solid-js";
import {CollectionService, RequestService, type Sent, type StoredCookies} from "../bindings/wayfare";
import {Scope, type Result as TestResult} from "../bindings/wayfare/internal/script";
import {Encoding, FailureKind, type Failure, type Request as HttpRequest, type Response as HttpResponse} from "../bindings/wayfare/internal/engine";
import type {Entry} from "../bindings/wayfare/internal/history";
import type {Saved} from "../bindings/wayfare/internal/storage";
import {currentCollection, foldersOf, library, loadCollections} from "./collections";
import {Method} from "./design-system/method";
import {closeDialog, openDialog} from "./dialogs";
import {environmentChanges, refreshEnvironments} from "./environments";
import {historyChanged, record} from "./history";
import {blankRow, fileName, withBlank, type Row} from "./lib/rows";
import {hasQuery, paramsFromUrl, urlName, urlWithParams} from "./lib/url";
import {AuthType, BodyType, RawFormat} from "./request";
import {fromFile, snapshot, toFile} from "./saved";
import {changeSettings, settings} from "./settings";

export {AuthType, BodyType, RawFormat};

export const CONTENT_TYPE = 'Content-Type';

const rawType: Record<RawFormat, string> = {
    [RawFormat.Text]: 'text/plain',
    [RawFormat.Xml]: 'application/xml',
    [RawFormat.Html]: 'text/html',
    [RawFormat.JavaScript]: 'application/javascript',
};

/** The key/value tables of a request; each value names its field. */
export enum Table {
    Params = 'params',
    Headers = 'headers',
    /** The fields of a URL-encoded body. */
    Form = 'form',
    /** The fields of a form-data body. */
    Multipart = 'multipart',
}

const NEW_NAME = 'New Request';
const NOT_SENT_NOTE = 'Send a request to see the response.';
const SENDING_NOTE = 'Sending…';
const NOT_SENT_TITLE = 'Could not send the request';
const CANCELLED_NOTE = 'Request cancelled.';

export type OpenRequest = {
    id: number;
    name: string;
    /** Where it is saved; none until it first is. */
    path?: string;
    /** Until then, where it was started from: collection or collection/folder. */
    place?: string;
    /** What the file or history entry holds, to tell whether the tab has changed since. */
    snapshot?: string;
    saveError?: string;
    method: Method;
    url: string;
    params: Row[];
    headers: Row[];
    body: string;
    bodyType: BodyType;
    rawFormat: RawFormat;
    form: Row[];
    multipart: Row[];
    /** The path of a binary body, or empty. */
    file: string;
    auth: AuthType;
    token: string;
    /** The scripts, before the request is sent and on its response; see internal/script. */
    pre: string;
    tests: string;
    sending: boolean;
    response?: HttpResponse;
    /** What each script found on the last send; none if it was not run. */
    preResult?: TestResult;
    testResult?: TestResult;
    /** Why the last send brought no response. */
    failure?: Failure;
    /** Shown while there is no response and no failure. */
    note: string;
    /** The history entry it was opened from; see entryKey. */
    entry?: string;
};

// The word a new request's name starts with; a GET with a query has its own.
const FILTER = 'Filter';
const verbs: Record<Method, string> = {
    [Method.Get]: 'Get',
    [Method.Post]: 'Create',
    [Method.Put]: 'Update',
    [Method.Patch]: 'Update',
    [Method.Delete]: 'Delete',
    [Method.Query]: 'Query',
};

/**
 * What a tab is called. One neither saved nor renamed is named after its method
 * and URL, and follows them as they change.
 */
export function nameOf(request: OpenRequest) {
    if (request.path || request.name !== NEW_NAME) return request.name;
    const address = urlName(request.url);
    if (!address) return NEW_NAME;
    const filtering = request.method === Method.Get && hasQuery(request.url);
    return `${filtering ? FILTER : verbs[request.method]} ${address}`;
}

let lastId = 0;

// The call in flight for each tab. Not in the store, as nothing draws it.
const calls = new Map<number, CancellablePromise<Sent>>();

function newRequest(): OpenRequest {
    return {
        id: ++lastId,
        name: NEW_NAME,
        method: Method.Get,
        url: '',
        params: withBlank([]),
        headers: withBlank([]),
        body: '',
        bodyType: BodyType.Json,
        rawFormat: RawFormat.Text,
        form: withBlank([]),
        multipart: withBlank([]),
        file: '',
        auth: AuthType.None,
        token: '',
        pre: '',
        tests: '',
        sending: false,
        note: NOT_SENT_NOTE,
    };
}

function opened(saved: Saved): OpenRequest {
    const request = {...newRequest(), ...fromFile(saved.request), path: saved.path};
    return {...request, snapshot: snapshot(request)};
}

// What a tab nothing has been typed into would write.
const untouched = snapshot(newRequest());

const first = newRequest();
// runner: the runner tab shown in place of the active request, if one is (see runner.ts)
const [state, setState] = createStore({open: [first], activeId: first.id, runner: undefined as number | undefined});

export {state};
export const active = createRoot(() => createMemo(() => state.open.find((r) => r.id === state.activeId)!));

/** Change the active request. */
function edit(change: (request: OpenRequest) => void) {
    setState((s) => change(s.open.find((r) => r.id === s.activeId)!));
}

/** Change a request by its tab, which may no longer be the active one, or open at all. */
function update(id: number, change: (request: OpenRequest) => void) {
    setState((s) => {
        const request = s.open.find((r) => r.id === id);
        if (request) change(request);
    });
}

export const show = (id: number) => setState((s) => {
    s.activeId = id;
    s.runner = undefined;
});

/** Show a runner tab in place of the active request. */
export const showRunner = (id: number | undefined) => setState((s) => { s.runner = id; });

/** The directory of a tab's request, saved or not. */
const placeOf = (request: OpenRequest) => request.path?.split('/').slice(0, -1).join('/') ?? request.place;

/** Open an empty tab, to be saved beside the request that was selected. */
export function openNew() {
    const place = placeOf(active());
    setState((s) => {
        const request = {...newRequest(), place};
        s.open.push(request);
        s.activeId = request.id;
        s.runner = undefined;
    });
}

/**
 * Where a tab not saved yet would go: the collection that is showing, as saves
 * always go into it, and the folder the tab was started in if that is there.
 */
export function destination(request: OpenRequest) {
    const collection = currentCollection();
    const [from, folder = ''] = request.place?.split('/') ?? [];
    return {collection, folder: from === collection && foldersOf(collection).includes(folder) ? folder : ''};
}

/** Show a saved request, in the tab it already has if there is one. */
export function openSaved(saved: Saved) {
    setState((s) => {
        let request = s.open.find((r) => r.path === saved.path);
        if (!request) {
            request = opened(saved);
            s.open.push(request);
        }
        s.activeId = request.id;
        s.runner = undefined;
    });
}

/** Tells entries apart; an id alone is used again once history is cleared. */
export const entryKey = (entry: Entry) => `${currentCollection()}/${entry.id}/${entry.at}`;

function fromEntry(entry: Entry): OpenRequest {
    const request = {...newRequest(), ...fromFile(entry.request), name: NEW_NAME, token: entry.token};
    return {...request, snapshot: snapshot(request), entry: entryKey(entry)};
}

/** Nothing in the tab would be missed if another request took its place. */
const isSpare = (request: OpenRequest) => !request.path && !holdsWork(request) && !request.sending && !request.response && !request.failure;

/**
 * Show a request from history: in the tab it already has, else in one that is
 * spare, else in a new one. It is not saved anywhere, and nothing is sent.
 */
export function openEntry(entry: Entry) {
    const filled = fromEntry(entry);
    const place = placeOf(active());
    setState((s) => {
        let request = s.open.find((r) => r.entry === filled.entry && !r.path && !holdsWork(r));
        if (!request) {
            const current = s.open.find((r) => r.id === s.activeId)!;
            if (isSpare(current)) {
                request = current;
                Object.assign(request, {...filled, id: current.id, place: current.place});
            } else {
                request = {...filled, place};
                s.open.push(request);
            }
        }
        s.activeId = request.id;
        s.runner = undefined;
    });
}

export const copyEntryCurl = (entry: Entry) => copyCurl(fromEntry(entry));

/** Open a history entry and ask what to save it as. */
export function saveEntry(entry: Entry) {
    openEntry(entry);
    flush(); // the tab must be there to be named
    void save();
}

/** The tab holds changes that its file does not. */
export const isDirty = (request: OpenRequest) => request.path !== undefined && snapshot(request) !== request.snapshot;

/** Closing the tab would lose something. */
export const holdsWork = (request: OpenRequest) => (request.path ? isDirty(request) : snapshot(request) !== (request.snapshot ?? untouched));

const SAVED_FOR = 2000; // ms the status bar says so

/** The tab that has just been written to its file. */
const [justSaved, setJustSaved] = createSignal<number>();
export {justSaved};
let savedTimer: number | undefined;

function announceSaved(id: number) {
    clearTimeout(savedTimer);
    setJustSaved(id);
    savedTimer = setTimeout(() => setJustSaved(undefined), SAVED_FOR);
}

const ARRIVING_FOR = 800; // ms, longer than the entrance of a response

/** The tab whose response has just come in. Only then is it animated, not each time it is shown. */
const [justAnswered, setJustAnswered] = createSignal<number>();
export {justAnswered};
let answeredTimer: number | undefined;

function announceAnswer(id: number) {
    clearTimeout(answeredTimer);
    setJustAnswered(id);
    answeredTimer = setTimeout(() => setJustAnswered(undefined), ARRIVING_FOR);
}

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** An error from Go, which starts in lower case, as a sentence. */
const sentence = (error: unknown) => {
    const text = message(error);
    return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
};

/** Write a tab to its file, or ask for a name if it has none. */
export async function save(id: number = active().id) {
    const request = state.open.find((r) => r.id === id);
    if (!request) return;
    if (!request.path) {
        openDialog({kind: 'save', id, name: nameOf(request)});
        return;
    }
    const written = snapshot(request);
    try {
        await CollectionService.Update(request.path, toFile(request));
        update(id, (r) => {
            r.snapshot = written;
            r.saveError = undefined;
        });
        announceSaved(id);
        await loadCollections();
    } catch (error) {
        update(id, (r) => { r.saveError = `Could not save. ${message(error)}`; });
    }
}

/** Close a tab, asking first if that would lose something. */
export function askClose(id: number) {
    const request = state.open.find((r) => r.id === id);
    if (!request) return;
    if (holdsWork(request)) openDialog({kind: 'close', ids: [id], name: nameOf(request)});
    else close(id);
}

export function askCloseOthers(id: number) {
    const unsaved = state.open.filter((r) => r.id !== id && holdsWork(r));
    if (unsaved.length) openDialog({kind: 'close', ids: unsaved.map((r) => r.id), name: nameOf(unsaved[0]), keep: id});
    else closeOthers(id);
}

/** The Save of the question asked before closing. A tab that cannot be saved stays open. */
export async function saveAndClose(id: number) {
    const request = state.open.find((r) => r.id === id);
    if (!request) return;
    if (!request.path) {
        openDialog({kind: 'save', id, name: nameOf(request), thenClose: true});
        return;
    }
    closeDialog();
    show(id); // where a failure is reported
    await save(id);
    const after = state.open.find((r) => r.id === id);
    if (after && !after.saveError && !isDirty(after)) close(id);
}

/**
 * After files are deleted: their tabs close, unless they hold changes, which
 * stay as requests that are not saved.
 */
function forget(gone: (path: string) => boolean) {
    for (const request of state.open.filter((r) => r.path !== undefined && gone(r.path))) {
        if (isDirty(request)) {
            update(request.id, (r) => {
                r.path = undefined;
                r.snapshot = undefined;
                r.saveError = undefined;
            });
        } else {
            close(request.id);
        }
    }
}

export async function remove(path: string) {
    await CollectionService.Delete(path);
    forget((p) => p === path);
    await loadCollections();
}

export async function removeFolder(folder: string) {
    await CollectionService.DeleteFolder(folder);
    forget((p) => p.startsWith(`${folder}/`));
    await loadCollections();
}

/** Rename a folder, and move the open tabs with it. Returns its new name. */
export async function renameFolder(folder: string, name: string) {
    const next = await CollectionService.RenameFolder(folder, name);
    setState((s) => {
        for (const request of s.open) {
            if (request.path?.startsWith(`${folder}/`)) request.path = next + request.path.slice(folder.length);
            if (request.place === folder || request.place?.startsWith(`${folder}/`)) request.place = next + request.place.slice(folder.length);
        }
    });
    await loadCollections();
    return next;
}

/** Save a tab for the first time. */
export async function saveNew(id: number, name: string, folder: string) {
    const request = state.open.find((r) => r.id === id);
    if (!request) return;
    const written = snapshot(request);
    const saved = await CollectionService.Create(currentCollection(), folder, {...toFile(request), name});
    update(id, (r) => {
        r.name = saved.request.name;
        r.path = saved.path;
        r.snapshot = written;
        r.saveError = undefined;
    });
    announceSaved(id);
    await loadCollections();
}

/** Rename a saved request, and the tab showing it, or else a tab that is not saved. */
export async function rename(target: {id?: number; path?: string}, name: string) {
    const {id, path} = target;
    if (!path) {
        if (id !== undefined) update(id, (r) => { r.name = name; });
        return undefined;
    }
    const saved = await CollectionService.Rename(path, name);
    setState((s) => {
        for (const request of s.open.filter((r) => r.path === path)) {
            request.name = saved.request.name;
            request.path = saved.path;
        }
    });
    await loadCollections();
    return saved.path;
}

/** Move a saved request to another folder, and its tab with it. Returns its new path. */
export async function move(path: string, folder: string) {
    const saved = await CollectionService.Move(path, folder);
    setState((s) => {
        for (const request of s.open.filter((r) => r.path === path)) request.path = saved.path;
    });
    await loadCollections();
    return saved.path;
}

/** Ask where a saved request should go. */
export function askMove(path: string) {
    const saved = library().requests?.find((r) => r.path === path);
    if (saved) openDialog({kind: 'move', path, name: saved.request.name, collection: saved.collection, folder: saved.folder});
}

/** Show another collection, with one empty tab in place of those open. */
export function showCollection(collection: string) {
    for (const id of calls.keys()) cancel(id);
    setState((s) => {
        const request = newRequest();
        s.open.splice(0, s.open.length, request);
        s.activeId = request.id;
        s.runner = undefined;
    });
    changeSettings({collection});
}

/** Switch collections, asking first if closing the tabs would lose something. */
export function switchCollection(collection: string) {
    if (collection === currentCollection()) return;
    const unsaved = state.open.filter(holdsWork);
    if (unsaved.length) openDialog({kind: 'close', ids: unsaved.map((r) => r.id), name: nameOf(unsaved[0]), switchTo: collection});
    else showCollection(collection);
}

/** Rename a collection, and move the open tabs with it. */
export async function renameCollection(collection: string, name: string) {
    const next = await CollectionService.RenameCollection(collection, name);
    setState((s) => {
        for (const request of s.open) {
            if (request.path?.startsWith(`${collection}/`)) request.path = next + request.path.slice(collection.length);
            if (request.place === collection || request.place?.startsWith(`${collection}/`)) request.place = next + request.place.slice(collection.length);
        }
    });
    await loadCollections();
    changeSettings({collection: next});
}

export async function removeCollection(collection: string) {
    await CollectionService.DeleteCollection(collection);
    forget((p) => p.startsWith(`${collection}/`));
    await loadCollections();
    historyChanged(); // one that stays, being the last, has the same name
}

const requestCount = (count: number) => (count === 1 ? '1 request' : `${count} requests`);

/** Say what went wrong where there is no form to say it in. */
const failed = (title: string) => (error: unknown) =>
    openDialog({kind: 'notice', title, message: error instanceof Error ? error.message : String(error), notes: []});

export async function exportCollection(collection: string) {
    try {
        const done = await CollectionService.Export(collection);
        if (!done.collection) return; // no file was chosen
        openDialog({
            kind: 'notice',
            title: 'Collection exported',
            message: `${requestCount(done.requests)} from “${done.collection}” written to ${done.path}. Tokens are not included.`,
            notes: done.notes ?? [],
        });
    } catch (error) {
        failed('Export failed')(error);
    }
}

/** Bring in a Postman collection and switch the sidebar to it. */
export async function importCollection() {
    try {
        const done = await CollectionService.Import();
        if (!done.collection) return;
        changeSettings({collection: currentCollection()}); // stay here while the list changes
        await loadCollections();
        // With unsaved tabs, stay: switching is then asked about when it is picked.
        const stay = state.open.some(holdsWork);
        if (!stay) showCollection(done.collection);
        const staying = stay ? ' Pick it in the sidebar to open it; your unsaved tabs are still here.' : '';
        openDialog({
            kind: 'notice',
            title: 'Collection imported',
            message: `${requestCount(done.requests)} imported into “${done.collection}”.${staying}`,
            notes: done.notes ?? [],
        });
    } catch (error) {
        failed('Import failed')(error);
    }
}

/** Save an empty request in a folder, given as collection/folder, and open it. */
export async function newInFolder(path: string) {
    const [collection, folder] = path.split('/');
    try {
        const saved = await CollectionService.Create(collection, folder, toFile(newRequest()));
        await loadCollections();
        openSaved(saved);
    } catch (error) {
        failed('New request failed')(error);
    }
}

/** Make a collection, and return its name. */
export async function createCollection(name: string) {
    const made = await CollectionService.CreateCollection(name);
    changeSettings({collection: currentCollection()}); // stay here while the list changes
    await loadCollections();
    return made;
}

export async function createFolder(collection: string, name: string) {
    await CollectionService.CreateFolder(collection, name);
    await loadCollections();
}

/** Ask for a tab's new name. */
export function askRename(id: number) {
    const request = state.open.find((r) => r.id === id);
    if (request) openDialog({kind: 'rename', id, path: request.path, name: nameOf(request)});
}

export function close(id: number) {
    cancel(id);
    setState((s) => {
        const index = s.open.findIndex((r) => r.id === id);
        s.open.splice(index, 1);
        if (!s.open.length) s.open.push(newRequest());
        if (s.activeId === id) s.activeId = s.open[Math.min(index, s.open.length - 1)].id;
    });
}

/** Open an unsaved copy of a tab next to it. */
export function duplicate(id: number) {
    setState((s) => {
        const index = s.open.findIndex((r) => r.id === id);
        const original = s.open[index];
        if (!original) return;
        const copy: OpenRequest = {
            ...newRequest(),
            name: `${nameOf(original)} copy`,
            place: placeOf(original),
            method: original.method,
            url: original.url,
            params: original.params.map((row) => ({...row})),
            headers: original.headers.map((row) => ({...row})),
            body: original.body,
            bodyType: original.bodyType,
            rawFormat: original.rawFormat,
            form: original.form.map((row) => ({...row})),
            multipart: original.multipart.map((row) => ({...row})),
            file: original.file,
            auth: original.auth,
            token: original.token,
        };
        s.open.splice(index + 1, 0, copy);
        s.activeId = copy.id;
        s.runner = undefined;
    });
}

export function closeOthers(id: number) {
    for (const other of calls.keys()) {
        if (other !== id) cancel(other);
    }
    setState((s) => {
        const keep = s.open.find((r) => r.id === id);
        if (!keep) return;
        s.open.splice(0, s.open.length, keep);
        s.activeId = id;
        s.runner = undefined;
    });
}

export const setMethod = (method: Method) => edit((r) => { r.method = method; });
export const setBody = (body: string) => edit((r) => { r.body = body; });
export const setBodyType = (type: BodyType) => edit((r) => { r.bodyType = type; });
export const setRawFormat = (format: RawFormat) => edit((r) => { r.rawFormat = format; });
export const setFile = (path: string) => edit((r) => { r.file = path; });
export const setAuth = (auth: AuthType) => edit((r) => { r.auth = auth; });
export const setToken = (token: string) => edit((r) => { r.token = token; });
/**
 * Take the scripts of a Postman collection, asking for the file. Returns what to
 * tell the user, or "" if no file was chosen. The scripts replace the tab's.
 */
export async function importScripts() {
    const request = active();
    const done = await RequestService.ImportScripts(nameOf(request));
    if (!done.path) return '';
    edit((r) => { r.pre = done.scripts.pre; r.tests = done.scripts.tests; });
    const notes = (done.notes ?? []).join(' ');
    return `Took the scripts of "${done.request}" from ${fileName(done.path)}. ${notes}`.trim();
}

/** Write the tab's request, scripts included, as a Postman collection. Returns what to tell the user, or "". */
export async function exportScripts() {
    const request = active();
    const done = await RequestService.ExportRequest({...toFile(request), name: nameOf(request)});
    return done.path ? `Exported to ${fileName(done.path)}. ${(done.notes ?? []).join(' ')}`.trim() : '';
}

export const setPre = (pre: string) => edit((r) => { r.pre = pre; });
export const setTests = (tests: string) => edit((r) => { r.tests = tests; });

export const setUrl = (url: string) => edit((r) => {
    r.url = url;
    r.params = withBlank(paramsFromUrl(url, r.params));
});

const syncUrl = (request: OpenRequest, table: Table) => {
    if (table === Table.Params) request.url = urlWithParams(request.url, request.params);
};

/** Writing in the blank last row ticks it and adds another. */
function grow(rows: Row[], index: number) {
    if (index !== rows.length - 1) return;
    rows[index].on = true;
    rows.push(blankRow());
}

export function setCell(table: Table, index: number, field: 'key' | 'value' | 'description', text: string) {
    edit((r) => {
        r[table][index][field] = text;
        grow(r[table], index);
        syncUrl(r, table);
    });
}

/** Turn a file field back into an empty text field. */
export function clearRowFile(index: number) {
    edit((r) => {
        r.multipart[index].isFile = false;
        r.multipart[index].value = '';
    });
}

/** Ask for a file; the answer goes to the tab that asked, whichever is active by then. */
async function chooseFile(change: (request: OpenRequest, path: string) => void) {
    const id = active().id;
    const path = await RequestService.ChooseFile();
    if (path) update(id, (r) => change(r, path));
}

export const chooseBodyFile = () => chooseFile((r, path) => { r.file = path; });

export const chooseRowFile = (index: number) => chooseFile((r, path) => {
    const row = r.multipart[index];
    if (!row) return;
    row.value = path;
    row.isFile = true;
    grow(r.multipart, index);
});

export function toggleRow(table: Table, index: number, on: boolean) {
    edit((r) => {
        r[table][index].on = on;
        syncUrl(r, table);
    });
}

export function removeRow(table: Table, index: number) {
    edit((r) => {
        r[table].splice(index, 1);
        syncUrl(r, table);
    });
}

/** The Content-Type that goes with the body's type, if the type alone decides it. */
export function bodyContentType(request: OpenRequest): string | undefined {
    switch (request.bodyType) {
        case BodyType.Json: return 'application/json';
        case BodyType.Raw: return rawType[request.rawFormat];
        case BodyType.UrlEncoded: return 'application/x-www-form-urlencoded';
        case BodyType.Multipart: return 'multipart/form-data';
        default: return undefined;
    }
}

const ticked = (rows: Row[]) => rows.filter((r) => r.on && r.key);

/** Whether the body would send anything, whatever its type. */
export function holdsBody(request: OpenRequest) {
    switch (request.bodyType) {
        case BodyType.None: return false;
        case BodyType.UrlEncoded: return ticked(request.form).length > 0;
        case BodyType.Multipart: return ticked(request.multipart).length > 0;
        case BodyType.Binary: return request.file !== '';
        default: return request.body.trim() !== '';
    }
}

function bodyToSend(request: OpenRequest): Pick<HttpRequest, 'encoding' | 'body' | 'fields' | 'file'> {
    const none = {encoding: Encoding.EncodingRaw, body: '', fields: [], file: ''};
    const fields = (rows: Row[]) => ticked(rows).map((r) => ({key: r.key, value: r.value, isFile: r.isFile ?? false}));
    switch (request.bodyType) {
        case BodyType.None: return none;
        case BodyType.UrlEncoded: return {...none, encoding: Encoding.EncodingURL, fields: fields(request.form)};
        case BodyType.Multipart: return {...none, encoding: Encoding.EncodingMultipart, fields: fields(request.multipart)};
        case BodyType.Binary: return {...none, encoding: Encoding.EncodingFile, file: request.file};
        default: return {...none, body: request.body};
    }
}

/**
 * What the engine is asked to send: the ticked headers, the body of the chosen
 * type, and the token if it is used. A text body with no Content-Type is given
 * one here; the engine does it for forms and files.
 */
function toSend(request: OpenRequest): HttpRequest {
    const headers = ticked(request.headers).map((r) => ({key: r.key, value: r.value}));
    const body = bodyToSend(request);
    const type = bodyContentType(request);
    if (body.body && type && !headers.some((h) => h.key.toLowerCase() === CONTENT_TYPE.toLowerCase())) {
        headers.push({key: CONTENT_TYPE, value: type});
    }
    return {
        method: request.method,
        url: request.url,
        headers,
        ...body,
        token: request.auth === AuthType.Bearer ? request.token : '',
        noRedirects: !settings().followRedirects,
        retries: settings().retries,
        reuse: settings().reuseConnections,
        noCookies: !settings().cookies,
        timeout: settings().timeout,
        skipVerify: !settings().verifyTls,
    };
}

/**
 * A saved request as a run sends it: what its tab holds if it is open, so that
 * unsaved edits and a typed token are used, and else its file.
 */
export function forRun(saved: Saved) {
    const request = state.open.find((r) => r.path === saved.path) ?? opened(saved);
    return {outgoing: toSend(request), file: toFile(request), bearer: request.auth === AuthType.Bearer, token: request.auth === AuthType.Bearer ? request.token : '', pre: request.pre, tests: request.tests};
}

/** Whose cookies a tab uses; one not saved yet belongs to the collection showing. */
export const collectionOf = (request: OpenRequest) => request.path?.split('/')[0] ?? currentCollection();

// Counts the times the jars may have changed, as only Go can see into them.
const [cookieChanges, setCookieChanges] = createSignal(0);
const cookiesChanged = () => setCookieChanges((n) => n + 1);

const NO_COOKIES: StoredCookies = {site: '', cookies: []};

/** The stored cookies that would go with the active request; none while cookies are off. */
const [storedCookies, setStoredCookies] = createSignal(NO_COOKIES);
export {storedCookies};

createRoot(() => createEffect(
    () => [settings().cookies, collectionOf(active()), settings().environment, active().url, cookieChanges(), environmentChanges()] as const,
    ([on, collection, environment, url]) => {
        let stale = false;
        const asked = on ? RequestService.Cookies(collection, environment, url) : Promise.resolve(NO_COOKIES);
        void asked.catch(() => NO_COOKIES).then((found) => {
            if (!stale) setStoredCookies(found);
        });
        return () => { stale = true; };
    },
));

/** Forget the stored cookies of one name that go with the active request. */
export async function removeCookie(name: string) {
    const request = active();
    await RequestService.RemoveCookie(collectionOf(request), settings().environment, request.url, name);
    cookiesChanged();
}

/** Forget the cookies for the domain of the active tab's URL. */
export async function clearCookies() {
    const request = active();
    await RequestService.ClearCookies(collectionOf(request), settings().environment, request.url);
    cookiesChanged();
}

// How a curl command starts, perhaps after a shell's prompt.
const CURL_COMMAND = /^\s*(\$ )?curl(\.exe)?\s/;

/**
 * If the text is a curl command, make a request of it and say so. It fills the
 * active tab if nothing is in it, and else a new one.
 */
export function pasteCurl(text: string) {
    if (!CURL_COMMAND.test(text)) return false;
    void importCurl(text);
    return true;
}

async function importCurl(text: string) {
    const id = active().id;
    const place = placeOf(active());
    try {
        const command = await RequestService.ParseCurl(text);
        const {name: _, ...filled} = {...fromFile(command.request), token: command.token};
        setState((s) => {
            const asked = s.open.find((r) => r.id === id);
            // one from history is not empty, though nothing in it is unsaved
            if (asked && !asked.path && !asked.entry && !holdsWork(asked)) {
                Object.assign(asked, filled);
                return;
            }
            const request = {...newRequest(), ...filled, place};
            s.open.push(request);
            s.activeId = request.id;
            s.runner = undefined;
        });
        if (command.notes?.length) {
            openDialog({kind: 'notice', title: 'cURL command pasted', message: 'The request was filled in, with these differences:', notes: command.notes});
        }
    } catch (error) {
        failed('Could not read the cURL command')(error);
    }
}

/** Put a request on the clipboard as a curl command, its token included. */
export async function copyCurl(request: OpenRequest) {
    try {
        await Clipboard.SetText(await RequestService.FormatCurl(settings().environment, toSend(request)));
    } catch (error) {
        failed('Copy as cURL failed')(error);
    }
}

/** The same for a saved request, with what its tab holds if it is open. */
export const copySavedCurl = (saved: Saved) => copyCurl(state.open.find((r) => r.path === saved.path) ?? opened(saved));

/** Send the active request. The answer goes to its tab, whichever is active by then. */
export async function send() {
    const request = active();
    if (request.sending) return;
    const id = request.id;
    const outgoing = toSend(request);
    const collection = collectionOf(request);
    // the scripts as they are now, whatever is typed while the request is out
    const scripts = {pre: request.pre, tests: request.tests};
    // as it is now, with its variables unfilled
    const sent = {at: Date.now(), request: toFile(request), token: request.auth === AuthType.Bearer ? request.token : ''};

    update(id, (r) => {
        r.sending = true;
        r.response = undefined;
        r.preResult = undefined;
        r.testResult = undefined;
        r.failure = undefined;
        r.note = SENDING_NOTE;
    });
    const call = RequestService.Send(collection, settings().environment, outgoing, scripts);
    calls.set(id, call);
    try {
        const answer = await call;
        const response = answer.response;
        if (!response.failure) announceAnswer(id);
        // a variable with no value, or a script that failed, stops a request before it goes
        if (response.failure?.kind !== FailureKind.FailureVariable && !answer.pre?.error) {
            record(collection, {...sent, status: response.status, duration: response.duration});
        }
        update(id, (r) => {
            r.sending = false;
            if (response.failure) r.failure = response.failure;
            else r.response = response;
            r.preResult = answer.pre ?? undefined;
            r.testResult = answer.tests ?? undefined;
        });
        // a script may have changed the environment's file
        if ([answer.pre, answer.tests].some((result) => result?.changes?.some((c) => c.scope === Scope.ScopeEnvironment))) {
            await refreshEnvironments();
        }
    } catch (error) {
        update(id, (r) => {
            r.sending = false;
            if (error instanceof CancelError) r.note = CANCELLED_NOTE;
            // refused before it was sent: a URL or a variable to put right
            else r.failure = {kind: FailureKind.FailureOther, title: NOT_SENT_TITLE, message: sentence(error), detail: '', attempts: 0};
        });
    } finally {
        calls.delete(id);
        cookiesChanged();
    }
}

/** The tab has been neither sent nor stopped. */
export const isUnsent = (request: OpenRequest) => !request.sending && !request.response && !request.failure && request.note === NOT_SENT_NOTE;

/** Stop a tab's request, if one is in flight. */
export function cancel(id: number) {
    calls.get(id)?.cancel();
}
