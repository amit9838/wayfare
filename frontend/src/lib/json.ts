export type JsonPart = {text: string; kind?: 'key' | 'string' | 'number' | 'keyword'};

const TOKEN = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?)/g;

/** Splits JSON text for colouring. The parts are rendered as text, never as HTML. */
export function jsonParts(json: string): JsonPart[] {
    const parts: JsonPart[] = [];
    let last = 0;
    for (const match of json.matchAll(TOKEN)) {
        const [text, string, colon, keyword] = match;
        const kind = string ? (colon ? 'key' : 'string') : keyword ? 'keyword' : 'number';
        parts.push({text: json.slice(last, match.index)}, {text: string ?? text, kind});
        if (colon) parts.push({text: colon});
        last = match.index + text.length;
    }
    parts.push({text: json.slice(last)});
    return parts;
}
