import type {Row} from "./keyvalue";

// The query string is edited as text, not through URLSearchParams, so that
// {{variables}} are never percent-encoded.

export function paramsFromUrl(url: string, previous: Row[], descriptions: Record<string, string> = {}): Row[] {
    const query = url.split('?').slice(1).join('?');
    const known = new Map(previous.filter((r) => r.description).map((r) => [r.key, r.description]));
    const enabled = query.split('&').filter(Boolean).map((pair) => {
        const [key, ...rest] = pair.split('=');
        return {on: true, key, value: rest.join('='), description: known.get(key) ?? descriptions[key]};
    });
    // rows switched off are not in the URL, so carry them over
    return [...enabled, ...previous.filter((r) => !r.on && (r.key || r.value))];
}

export function urlWithParams(url: string, rows: Row[]): string {
    const query = rows.filter((r) => r.on && (r.key || r.value))
        .map((r) => (r.value ? `${r.key}=${r.value}` : r.key))
        .join('&');
    const base = url.split('?')[0];
    return query ? `${base}?${query}` : base;
}

/** Colours {{variables}} and query values in a copy of the URL drawn behind the input. */
export function highlightUrl(host: HTMLElement, url: string) {
    const parts = url.split(/(\{\{[^{}]*\}\}|=[^&{}]+)/);
    host.replaceChildren(...parts.filter(Boolean).flatMap((part) => {
        const span = document.createElement('span');
        if (part.startsWith('{{')) {
            span.className = 'url-variable';
            span.textContent = part;
        } else if (part.startsWith('=') && url.includes('?')) {
            span.className = 'url-value';
            span.textContent = part.slice(1);
            return ['=', span];
        } else {
            span.textContent = part;
        }
        return [span];
    }));
}
