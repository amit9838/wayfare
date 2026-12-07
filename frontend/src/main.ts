import {enableMethodSelects, enableTabs} from "./design-system";
import {collections, initiallyOpen, workspace, type Folder, type Method, type SampleResponse, type SavedRequest} from "./sample";
import {renderKeyValue, type Row} from "./keyvalue";
import {highlightUrl, paramsFromUrl, urlWithParams} from "./url";
import {highlightJson, renderTiming} from "./response";
import "./app.css";

type OpenRequest = {
    name: string;
    source?: SavedRequest;
    method: Method;
    url: string;
    params: Row[];
    headers: Row[];
    body: string;
    auth: string;
    token: string;
    response?: SampleResponse;
    note: string;
};

const NOT_SENT = 'Send a request to see the response.';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const openTabs = $('open-tabs');
const method = $<HTMLSelectElement>('method');
const url = $<HTMLInputElement>('url');
const body = $<HTMLTextAreaElement>('body');
const authType = $<HTMLSelectElement>('auth-type');
const token = $<HTMLInputElement>('token');
const search = $<HTMLInputElement>('search');

function newRequest(source?: SavedRequest): OpenRequest {
    return {
        name: source?.name ?? 'Untitled request',
        source,
        method: source?.method ?? 'GET',
        url: source?.url ?? '',
        params: paramsFromUrl(source?.url ?? '', [], source?.descriptions),
        headers: (source?.headers ?? []).map((row) => ({...row})),
        body: '',
        auth: 'No auth',
        token: '',
        response: source?.response,
        note: source?.response ? '' : NOT_SENT,
    };
}

const open: OpenRequest[] = initiallyOpen.map(newRequest);
let active = open[0];

function tag(m: Method) {
    const el = document.createElement('span');
    el.className = 'method';
    el.dataset.method = m;
    el.textContent = m;
    return el;
}

function renderTabs() {
    openTabs.replaceChildren(...open.map((request) => {
        const wrap = document.createElement('div');
        wrap.className = request === active ? 'open-tab is-active' : 'open-tab';

        const tab = document.createElement('button');
        tab.type = 'button';
        tab.className = 'tab';
        tab.setAttribute('role', 'tab');
        tab.setAttribute('aria-selected', String(request === active));
        tab.tabIndex = request === active ? 0 : -1;
        tab.append(tag(request.method), request.name);
        tab.addEventListener('click', () => show(request));
        tab.addEventListener('keydown', (e) => {
            const step = {ArrowRight: 1, ArrowLeft: -1}[e.key];
            if (!step) return;
            e.preventDefault();
            show(open[(open.indexOf(request) + step + open.length) % open.length]);
            openTabs.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
        });

        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'close';
        close.textContent = '×';
        close.setAttribute('aria-label', `Close ${request.name}`);
        close.addEventListener('click', () => closeRequest(request));

        wrap.append(tab, close);
        return wrap;
    }));
}

function renderUrl() {
    url.value = active.url;
    highlightUrl($('url-highlight'), active.url);
    $('url-highlight').scrollLeft = url.scrollLeft;
}

function renderCounts() {
    const count = (rows: Row[]) => String(rows.filter((r) => r.on && r.key).length || '');
    $('params-count').textContent = count(active.params);
    $('headers-count').textContent = count(active.headers);
}

function renderParams() {
    renderKeyValue($('params-table'), active.params, {
        noun: 'Parameter',
        descriptions: true,
        onChange: () => {
            active.url = urlWithParams(active.url, active.params);
            renderUrl();
            renderCounts();
        },
    });
}

function renderResponse() {
    const response = active.response;
    $('status').textContent = response?.status ?? '';
    $('status').className = response ? 'status status-success' : 'status';
    $('time').textContent = response?.time ?? '';
    $('size').textContent = response?.size ?? '';
    $('tests-count').textContent = response?.tests ?? '';
    $('timing').hidden = $('json').hidden = !response;
    if (response) {
        renderTiming($('timing'), response.timing);
        highlightJson($('json'), response.body);
    }
    $('response-note').textContent = active.note;
}

function show(request: OpenRequest) {
    active = request;
    method.value = request.method;
    method.dataset.method = request.method;
    body.value = request.body;
    authType.value = request.auth;
    token.value = request.token;
    $('token-field').hidden = request.auth !== 'Bearer token';

    const file = document.createElement('code');
    file.textContent = request.source?.file ?? '';
    $('saved').replaceChildren(...(request.source ? ['Saved to ', file] : ['Not saved yet']));

    renderUrl();
    renderParams();
    renderKeyValue($('req-headers'), request.headers, {noun: 'Header', onChange: renderCounts});
    renderCounts();
    renderResponse();
    renderTabs();
    document.querySelectorAll<HTMLElement>('.request').forEach((el) => {
        el.setAttribute('aria-current', String(el.dataset.file === request.source?.file));
    });
}

function closeRequest(request: OpenRequest) {
    const index = open.indexOf(request);
    open.splice(index, 1);
    if (!open.length) open.push(newRequest());
    show(request === active ? open[Math.min(index, open.length - 1)] : active);
}

function openRequest(request: OpenRequest) {
    open.push(request);
    show(request);
}

function treeNode(item: Folder | SavedRequest, query: string): HTMLElement | null {
    if ('items' in item) {
        const matches = item.name.toLowerCase().includes(query);
        const children = item.items
            .map((child) => treeNode(child, matches ? '' : query))
            .filter((el): el is HTMLElement => el !== null);
        if (!children.length) return null;
        const details = document.createElement('details');
        details.open = !item.closed || query !== '';
        const summary = document.createElement('summary');
        summary.textContent = item.name;
        details.append(summary, ...children);
        return details;
    }
    if (!`${item.method} ${item.name} ${item.url}`.toLowerCase().includes(query)) return null;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'request';
    button.dataset.file = item.file;
    button.setAttribute('aria-current', String(active.source === item));
    button.append(tag(item.method), item.name);
    button.addEventListener('click', () => {
        const existing = open.find((r) => r.source === item);
        existing ? show(existing) : openRequest(newRequest(item));
    });
    return button;
}

function renderTree() {
    const query = search.value.trim().toLowerCase();
    const nodes = collections.map((c) => treeNode(c, query)).filter((el): el is HTMLElement => el !== null);
    $('tree').replaceChildren(...(nodes.length ? nodes : ['No matching requests']));
}

$('new-tab').addEventListener('click', () => openRequest(newRequest()));
$('new-request').addEventListener('click', () => openRequest(newRequest()));
method.addEventListener('change', () => { active.method = method.value as Method; renderTabs(); });
url.addEventListener('input', () => {
    active.url = url.value;
    active.params = paramsFromUrl(active.url, active.params, active.source?.descriptions);
    renderUrl();
    renderParams();
    renderCounts();
});
url.addEventListener('scroll', () => { $('url-highlight').scrollLeft = url.scrollLeft; });
document.addEventListener('selectionchange', () => { $('url-highlight').scrollLeft = url.scrollLeft; });
body.addEventListener('input', () => { active.body = body.value; });
authType.addEventListener('change', () => { active.auth = authType.value; $('token-field').hidden = authType.value !== 'Bearer token'; });
token.addEventListener('input', () => { active.token = token.value; });
search.addEventListener('input', renderTree);

$('urlbar').addEventListener('submit', (e) => {
    e.preventDefault();
    // drop any sample response, so it is never mistaken for the result of this send
    active.response = undefined;
    active.note = 'Sending requests is not implemented yet.';
    renderResponse();
});

document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        search.focus();
    }
});

$('theme').addEventListener('click', () => {
    const root = document.documentElement;
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    $('theme').textContent = next === 'dark' ? 'Light theme' : 'Dark theme';
});

$('workspace-name').textContent = workspace.name;
$('branch').textContent = workspace.branch;
$('changes').textContent = workspace.changes;
$('cookies').textContent = workspace.cookies;

enableTabs();
enableMethodSelects();
renderTree();
show(active);
