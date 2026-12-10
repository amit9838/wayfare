import {describe, expect, it} from 'vitest';
import {formatJson} from './json';

describe('formatJson', () => {
    it('indents JSON, two spaces to a level', () => {
        expect(formatJson('{"a":[1,{"b":null}],"c":{}}')).toEqual({
            text: '{\n  "a": [\n    1,\n    {\n      "b": null\n    }\n  ],\n  "c": {}\n}',
            problem: undefined,
        });
    });

    it('copies numbers as written, so a long one keeps every digit', () => {
        expect(formatJson('{"id": 12345678901234567890, "x": 1.50}').text).toBe('{\n  "id": 12345678901234567890,\n  "x": 1.50\n}');
    });

    it('keeps a {{variable}} in the place of a value', () => {
        expect(formatJson('{"id": {{id}}}')).toEqual({text: '{\n  "id": {{id}}\n}', problem: undefined});
    });

    it('converts JavaScript object syntax, and says the first thing that was not JSON', () => {
        expect(formatJson("{a: 'x', b: [1,],}")).toEqual({
            text: '{\n  "a": "x",\n  "b": [\n    1\n  ]\n}',
            problem: {at: 1, message: 'keys need double quotes'},
        });
    });

    it('takes out comments', () => {
        expect(formatJson('// note\n{"a": 1 /* one */}')).toEqual({
            text: '{\n  "a": 1\n}',
            problem: {at: 0, message: 'JSON has no comments'},
        });
    });

    it('fixes a number JSON does not allow', () => {
        expect(formatJson('[+1, .5, 007, 2.]')).toEqual({
            text: '[\n  1,\n  0.5,\n  7,\n  2\n]',
            problem: {at: 1, message: 'not a JSON number'},
        });
    });

    it('gives no text when it cannot be read, and where it stopped', () => {
        expect(formatJson('{"a": 1')).toEqual({problem: {at: 7, message: 'expected , or }'}});
        expect(formatJson('{"a": "open')).toEqual({problem: {at: 6, message: 'unclosed string'}});
        expect(formatJson('[1] x')).toEqual({problem: {at: 4, message: 'unexpected text after the value'}});
    });
});
