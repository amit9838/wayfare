// Indents HTML and XML so that it can be read. It only moves white space between
// tags: what is shown is still the source, and nothing in it is run or rendered.

export type Markup = 'html' | 'xml';

const INDENT = '  ';
const MAX_DEPTH = 60; // deeper lines stay here, so a hostile body cannot grow without end
const INLINE_TEXT = 80; // the longest text kept on one line with its tags

// A quoted value may hold < and >. Each choice starts differently, so a broken
// tag fails quickly.
const TAG = /<\/?[A-Za-z_:](?:"[^"]*"|'[^']*'|[^'"<>])*>/y;
const NAME = /^<\/?([^\s/>]+)/;

/** HTML elements that never have an end tag. */
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
/** HTML elements whose content is not markup, or minds its white space. */
const VERBATIM = new Set(['script', 'style', 'pre', 'textarea']);
/** HTML elements that the next one of their kind closes, if they were left open. */
const SELF_ENDING = new Set(['li', 'p', 'option', 'tr', 'td', 'th', 'dt', 'dd']);
/** Comments and the like: each runs to its own ending. */
const BLOCKS = [['<!--', '-->'], ['<![CDATA[', ']]>'], ['<?', '?>'], ['<!', '>']];

export function formatMarkup(source: string, kind: Markup): string {
    const html = kind === 'html';
    const lines: string[] = [];
    const open: string[] = [];
    let at = 0;

    const add = (text: string) => lines.push(INDENT.repeat(Math.min(open.length, MAX_DEPTH)) + text);
    /** Where `end` finishes, or the end of the source if it never comes. */
    const past = (end: string, from: number) => {
        const found = source.indexOf(end, from);
        return found < 0 ? source.length : found + end.length;
    };
    const take = (to: number) => {
        const part = source.slice(at, to);
        at = to;
        return part;
    };
    const tagAt = (position: number) => {
        TAG.lastIndex = position;
        return TAG.exec(source)?.[0];
    };
    const nameOf = (tag: string) => {
        const name = NAME.exec(tag)![1];
        return html ? name.toLowerCase() : name;
    };

    while (at < source.length) {
        const block = BLOCKS.find(([start]) => source.startsWith(start, at));
        if (block) {
            add(take(past(block[1], at + block[0].length)));
            continue;
        }

        const tag = tagAt(at);
        if (!tag) {
            const next = source.indexOf('<', at + 1);
            for (const line of take(next < 0 ? source.length : next).split('\n')) {
                if (line.trim()) add(line.trim());
            }
            continue;
        }

        at += tag.length;
        const name = nameOf(tag);
        if (tag.startsWith('</')) {
            // Close back to its opening tag; an end tag with none moves nothing.
            const opened = open.lastIndexOf(name);
            if (opened >= 0) open.length = opened;
            add(tag);
            continue;
        }
        if (tag.endsWith('/>') || (html && VOID.has(name))) {
            add(tag);
            continue;
        }
        if (html && VERBATIM.has(name)) {
            const end = new RegExp(`</${name}\\s*>`, 'ig');
            end.lastIndex = at;
            add(tag + take(end.exec(source) ? end.lastIndex : source.length));
            continue;
        }
        if (html && SELF_ENDING.has(name) && open[open.length - 1] === name) open.pop();

        // An element holding only a little text, or nothing, stays on one line.
        const next = source.indexOf('<', at);
        const text = next < 0 ? '' : source.slice(at, next).trim();
        const end = next < 0 ? undefined : tagAt(next);
        if (end?.startsWith('</') && nameOf(end) === name && text.length <= INLINE_TEXT && !text.includes('\n')) {
            add(tag + text + end);
            at = next + end.length;
            continue;
        }
        add(tag);
        open.push(name);
    }
    return lines.join('\n');
}
