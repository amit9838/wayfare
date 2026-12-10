import {describe, expect, it} from 'vitest';
import {blankRow, countRows, fileName, withBlank} from './rows';

describe('withBlank', () => {
    it('ends a table with one blank row', () => {
        expect(withBlank([])).toEqual([blankRow()]);
        const rows = [{on: true, key: 'a', value: '1'}];
        expect(withBlank(rows)).toEqual([...rows, blankRow()]);
    });

    it('adds none when the last row is blank already', () => {
        const rows = [{on: true, key: 'a', value: '1'}, blankRow()];
        expect(withBlank(rows)).toBe(rows);
    });
});

describe('countRows', () => {
    it('counts the rows that are on and have a key, and is empty for none', () => {
        expect(countRows([{on: true, key: 'a', value: ''}, {on: false, key: 'b', value: ''}, {on: true, key: '', value: 'x'}])).toBe('1');
        expect(countRows([])).toBe('');
    });
});

describe('fileName', () => {
    it('takes the last part of a path with either slash', () => {
        expect(fileName('/home/me/photo.png')).toBe('photo.png');
        expect(fileName('C:\\Users\\me\\data.json')).toBe('data.json');
        expect(fileName('plain.txt')).toBe('plain.txt');
    });
});
