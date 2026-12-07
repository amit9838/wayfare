import {createMemo, createRoot, createStore} from "solid-js";
import {Method} from "./design-system/method";
import {blankRow, withBlank, type Row} from "./lib/rows";
import {paramsFromUrl, urlWithParams} from "./lib/url";
import {initiallyOpen, type SampleResponse, type SavedRequest} from "./sample";

export enum AuthType {
    None = 'No auth',
    Bearer = 'Bearer token',
}

/** The key/value tables of a request; each value names its field. */
export enum Table {
    Params = 'params',
    Headers = 'headers',
}

const UNTITLED_NAME = 'Untitled request';
const NOT_SENT_NOTE = 'Send a request to see the response.';
const NO_SEND_NOTE = 'Sending requests is not implemented yet.';

export type OpenRequest = {
    id: number;
    name: string;
    source?: SavedRequest;
    method: Method;
    url: string;
    params: Row[];
    headers: Row[];
    body: string;
    auth: AuthType;
    token: string;
    response?: SampleResponse;
    note: string;
};

let lastId = 0;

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
        auth: AuthType.None,
        token: '',
        response: source?.response,
        note: source?.response ? '' : NOT_SENT_NOTE,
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
            auth: original.auth,
            token: original.token,
        };
        s.open.splice(index + 1, 0, copy);
        s.activeId = copy.id;
    });
}

export function closeOthers(id: number) {
    setState((s) => {
        const keep = s.open.find((r) => r.id === id);
        if (!keep) return;
        s.open.splice(0, s.open.length, keep);
        s.activeId = id;
    });
}

export const setMethod = (method: Method) => edit((r) => { r.method = method; });
export const setBody = (body: string) => edit((r) => { r.body = body; });
export const setAuth = (auth: AuthType) => edit((r) => { r.auth = auth; });
export const setToken = (token: string) => edit((r) => { r.token = token; });

export const setUrl = (url: string) => edit((r) => {
    r.url = url;
    r.params = withBlank(paramsFromUrl(url, r.params, r.source?.descriptions));
});

const syncUrl = (request: OpenRequest, table: Table) => {
    if (table === Table.Params) request.url = urlWithParams(request.url, request.params);
};

export function setCell(table: Table, index: number, field: 'key' | 'value' | 'description', text: string) {
    edit((r) => {
        const rows = r[table];
        rows[index][field] = text;
        if (index === rows.length - 1) {
            rows[index].on = true;
            rows.push(blankRow());
        }
        syncUrl(r, table);
    });
}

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

export const send = () => edit((r) => {
    // drop any sample response, so it is never mistaken for the result of this send
    r.response = undefined;
    r.note = NO_SEND_NOTE;
});
