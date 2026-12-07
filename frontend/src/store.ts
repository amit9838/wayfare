import {CancelError, type CancellablePromise} from "@wailsio/runtime";
import {createMemo, createRoot, createStore} from "solid-js";
import {RequestService} from "../bindings/wayfare";
import {Encoding, type Request as HttpRequest, type Response as HttpResponse} from "../bindings/wayfare/internal/engine";
import {Method} from "./design-system/method";
import {blankRow, withBlank, type Row} from "./lib/rows";
import {paramsFromUrl, urlWithParams} from "./lib/url";
import {initiallyOpen, type SavedRequest} from "./sample";
import {settings} from "./settings";

export enum AuthType {
    None = 'No auth',
    Bearer = 'Bearer token',
}

export enum BodyType {
    None = 'None',
    Json = 'JSON',
    Raw = 'Raw',
    UrlEncoded = 'URL encoded',
    Multipart = 'Form-data',
    Binary = 'Binary',
}

export enum RawFormat {
    Text = 'Text',
    Xml = 'XML',
    Html = 'HTML',
    JavaScript = 'JavaScript',
}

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

const UNTITLED_NAME = 'Untitled request';
const NOT_SENT_NOTE = 'Send a request to see the response.';
const SENDING_NOTE = 'Sending…';
const FAILED_NOTE = 'Could not send the request.';
const CANCELLED_NOTE = 'Request cancelled.';

export type OpenRequest = {
    id: number;
    name: string;
    source?: SavedRequest;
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
    sending: boolean;
    response?: HttpResponse;
    /** Shown while there is no response. */
    note: string;
};

let lastId = 0;

// The call in flight for each tab. Not in the store, as nothing draws it.
const calls = new Map<number, CancellablePromise<HttpResponse>>();

function newRequest(source?: SavedRequest): OpenRequest {
    const url = source?.url ?? '';
    return {
        id: ++lastId,
        name: source?.name ?? UNTITLED_NAME,
        source,
        method: source?.method ?? Method.Get,
        url,
        params: withBlank(paramsFromUrl(url, [], source?.descriptions)),
        headers: withBlank((source?.headers ?? []).map((row) => ({...row}))),
        body: '',
        bodyType: BodyType.Json,
        rawFormat: RawFormat.Text,
        form: withBlank([]),
        multipart: withBlank([]),
        file: '',
        auth: AuthType.None,
        token: '',
        sending: false,
        note: NOT_SENT_NOTE,
    };
}

const first = initiallyOpen.map(newRequest);
const [state, setState] = createStore({open: first, activeId: first[0].id});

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

export const show = (id: number) => setState((s) => { s.activeId = id; });

export function openNew(source?: SavedRequest) {
    setState((s) => {
        const existing = source && s.open.find((r) => r.source?.file === source.file);
        if (existing) {
            s.activeId = existing.id;
            return;
        }
        const request = newRequest(source);
        s.open.push(request);
        s.activeId = request.id;
    });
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
            name: `${original.name} copy`,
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
    });
}

export const setMethod = (method: Method) => edit((r) => { r.method = method; });
export const setBody = (body: string) => edit((r) => { r.body = body; });
export const setBodyType = (type: BodyType) => edit((r) => { r.bodyType = type; });
export const setRawFormat = (format: RawFormat) => edit((r) => { r.rawFormat = format; });
export const setFile = (path: string) => edit((r) => { r.file = path; });
export const setAuth = (auth: AuthType) => edit((r) => { r.auth = auth; });
export const setToken = (token: string) => edit((r) => { r.token = token; });

export const setUrl = (url: string) => edit((r) => {
    r.url = url;
    r.params = withBlank(paramsFromUrl(url, r.params, r.source?.descriptions));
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
    };
}

/** Send the active request. The answer goes to its tab, whichever is active by then. */
export async function send() {
    const request = active();
    if (request.sending) return;
    const id = request.id;
    const message = toSend(request);

    update(id, (r) => {
        r.sending = true;
        r.response = undefined;
        r.note = SENDING_NOTE;
    });
    const call = RequestService.Send(message);
    calls.set(id, call);
    try {
        const response = await call;
        update(id, (r) => {
            r.sending = false;
            r.response = response;
        });
    } catch (error) {
        update(id, (r) => {
            r.sending = false;
            r.note = error instanceof CancelError ? CANCELLED_NOTE : `${FAILED_NOTE} ${error instanceof Error ? error.message : error}`;
        });
    } finally {
        calls.delete(id);
    }
}

/** Stop a tab's request, if one is in flight. */
export function cancel(id: number) {
    calls.get(id)?.cancel();
}
