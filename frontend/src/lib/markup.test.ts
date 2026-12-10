import {describe, expect, it} from 'vitest';
import {formatMarkup} from './markup';

describe('formatMarkup', () => {
    it('indents each element under its parent', () => {
        expect(formatMarkup('<ul><li>a</li><li>b</li></ul>', 'html')).toBe('<ul>\n  <li>a</li>\n  <li>b</li>\n</ul>');
    });

    it('reads a > inside a quoted value, and a tag that closes itself', () => {
        expect(formatMarkup('<a><b x="1>2">t</b><c/></a>', 'xml')).toBe('<a>\n  <b x="1>2">t</b>\n  <c/>\n</a>');
    });

    it('knows the HTML elements with no end tag, and leaves a script as it is', () => {
        expect(formatMarkup('<p>one<br>two</p><script>if (a<b) x()</script>', 'html')).toBe('<p>\n  one\n  <br>\n  two\n</p>\n<script>if (a<b) x()</script>');
    });

    it('keeps comments and CDATA whole', () => {
        expect(formatMarkup('<!-- c --><r><![CDATA[<x>]]></r>', 'xml')).toBe('<!-- c -->\n<r>\n  <![CDATA[<x>]]>\n</r>');
    });

    it('stops indenting at a depth, so a hostile body cannot grow without end', () => {
        const deep = formatMarkup('<a>'.repeat(100), 'xml').split('\n');
        expect(deep.at(-1)).toBe(`${'  '.repeat(60)}<a>`);
    });
});
