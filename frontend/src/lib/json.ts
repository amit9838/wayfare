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

export type JsonProblem = {at: number; message: string};

/**
 * What can be made of a body: `text` is it as indented JSON, absent if it cannot
 * be converted; `problem` is the first reason it is not already JSON.
 */
export type JsonResult = {text?: string; problem?: JsonProblem};

const SPACE = /(?:\s|\/\/[^\n]*|\/\*[\s\S]*?\*\/)+/y;
const STRING = /"(?:\\[\s\S]|[^"\\\n])*"|'(?:\\[\s\S]|[^'\\\n])*'/y;
const NUMBER = /[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/y;
const WORD = /[A-Za-z_$][\w$]*/y;
const VARIABLE = /\{\{[^{}]*\}\}/y;
const STRICT_NUMBER = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/;

/**
 * Reads JSON, and the JavaScript object syntax often pasted in its place: bare
 * keys, single quotes, trailing commas and comments. Values are copied as they
 * are written, never parsed, so a long number keeps every digit.
 */
export function formatJson(source: string): JsonResult {
    let at = 0;
    let problem: JsonProblem | undefined;

    const note = (message: string, where = at) => { problem ??= {at: where, message}; };
    const fail = (message: string): never => { throw {at, message}; };

    const match = (pattern: RegExp) => {
        pattern.lastIndex = at;
        const found = pattern.exec(source)?.[0];
        if (found !== undefined) at += found.length;
        return found;
    };
    const space = () => {
        const start = at;
        const found = match(SPACE);
        if (found?.includes('/')) note('JSON has no comments', start + found.indexOf('/'));
    };
    const take = (char: string) => {
        space();
        if (source[at] !== char) return false;
        at++;
        return true;
    };

    function string(raw: string, start: number): string {
        if (raw[0] === "'") note('strings need double quotes', start);
        const text = raw.slice(1, -1).replace(/\\u[0-9a-fA-F]{4}|\\[\s\S]|["\u0000-\u001f]/g, (part) => {
            if (part.length === 6 || /^\\["\\/bfnrt]$/.test(part)) return part;
            if (part === "\\'") return "'";
            if (part[0] === '\\') return fail(`unknown escape ${part}`);
            if (part === '"') return '\\"'; // only a single-quoted string gets here
            note('control characters must be escaped', start);
            return JSON.stringify(part).slice(1, -1);
        });
        return `"${text}"`;
    }

    function number(raw: string, start: number): string {
        if (STRICT_NUMBER.test(raw)) return raw;
        note('not a JSON number', start);
        return raw.replace(/^\+/, '').replace(/^(-?)0+(?=\d)/, '$1').replace(/^(-?)\./, '$10.').replace(/\.(?!\d)/, '');
    }

    function key(): string {
        space();
        const start = at;
        const quoted = match(STRING);
        if (quoted) return string(quoted, start);
        const bare = match(WORD) ?? fail('expected a key');
        note('keys need double quotes', start);
        return `"${bare}"`;
    }

    /** The items of an object or array, up to its closing bracket. */
    function list(close: '}' | ']', indent: string, item: (inner: string) => string): string {
        const open = close === '}' ? '{' : '[';
        const inner = `${indent}  `;
        const items: string[] = [];
        while (!take(close)) {
            items.push(inner + item(inner));
            const comma = take(',');
            if (take(close)) {
                if (comma) note('trailing comma', source.lastIndexOf(',', at - 1));
                break;
            }
            if (!comma) fail(`expected , or ${close}`);
        }
        return items.length ? `${open}\n${items.join(',\n')}\n${indent}${close}` : open + close;
    }

    function value(indent: string): string {
        space();
        const start = at;
        const variable = match(VARIABLE);
        if (variable) return variable;
        if (take('{')) return list('}', indent, (inner) => {
            const name = key();
            if (!take(':')) fail('expected :');
            return `${name}: ${value(inner)}`;
        });
        if (take('[')) return list(']', indent, value);
        const quoted = match(STRING);
        if (quoted) return string(quoted, start);
        const digits = match(NUMBER);
        if (digits) return number(digits, start);
        const word = match(WORD);
        if (word === 'true' || word === 'false' || word === 'null') return word;
        at = start;
        return fail(source[at] === '"' || source[at] === "'" ? 'unclosed string' : 'expected a value');
    }

    try {
        const text = value('');
        space();
        if (at < source.length) fail('unexpected text after the value');
        return {text, problem};
    } catch (error) {
        return {problem: problem ?? (error as JsonProblem)};
    }
}
