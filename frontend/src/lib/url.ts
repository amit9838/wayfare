import type {Row} from "./rows";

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

export type UrlPart = {text: string; kind: 'plain' | 'variable' | 'value'};

/** Splits a URL so {{variables}} and query values can be coloured. */
export function urlParts(url: string): UrlPart[] {
    return url.split(/(\{\{[^{}]*\}\}|=[^&{}]+)/).filter(Boolean).flatMap((text): UrlPart[] => {
        if (text.startsWith('{{')) return [{text, kind: 'variable'}];
        if (text.startsWith('=') && url.includes('?')) return [{text: '=', kind: 'plain'}, {text: text.slice(1), kind: 'value'}];
        return [{text, kind: 'plain'}];
    });
}
