import type {SampleResponse} from "./sample";

const TOKEN = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?)/g;

/** Syntax colouring built from text nodes, so response content is never parsed as HTML. */
export function highlightJson(host: HTMLElement, json: string) {
    const out: Array<string | Node> = [];
    let last = 0;
    for (const match of json.matchAll(TOKEN)) {
        const [text, string, colon, keyword] = match;
        const span = document.createElement('span');
        span.className = string ? (colon ? 'json-key' : 'json-string') : keyword ? 'json-keyword' : 'json-number';
        span.textContent = string ?? text;
        out.push(json.slice(last, match.index), span, colon ?? '');
        last = match.index! + text.length;
    }
    out.push(json.slice(last));
    host.replaceChildren(...out);
}

export function renderTiming(host: HTMLElement, timing: SampleResponse['timing']) {
    host.replaceChildren(...timing.map(({phase, start, end}) => {
        const row = document.createElement('div');
        row.className = 'timing-row';
        const name = document.createElement('span');
        name.textContent = phase;
        const track = document.createElement('span');
        track.className = 'timing-track';
        const bar = document.createElement('span');
        bar.className = `timing-bar timing-${phase.toLowerCase()}`;
        bar.style.left = `${start}%`;
        bar.style.width = `${end - start}%`;
        track.append(bar);
        row.append(name, track);
        return row;
    }));
}
