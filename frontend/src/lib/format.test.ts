import {describe, expect, it} from 'vitest';
import {clock, dayOf, formatLimit, formatPhase, formatSize, formatTime, plural, statusVariant} from './format';

describe('formatTime', () => {
    it('shows tenths below 10 ms, whole ms below a second, then seconds', () => {
        expect(formatTime(5.2)).toBe('5.2 ms');
        expect(formatTime(250.4)).toBe('250 ms');
        expect(formatTime(1500)).toBe('1.50 s');
    });
});

describe('formatPhase', () => {
    it('shows whole ms, and <1 ms for less', () => {
        expect(formatPhase(0.4)).toBe('<1 ms');
        expect(formatPhase(12.6)).toBe('13 ms');
        expect(formatPhase(2000)).toBe('2.00 s');
    });
});

describe('formatSize', () => {
    it('shows bytes, then KB and MB to one decimal', () => {
        expect(formatSize(512)).toBe('512 B');
        expect(formatSize(1536)).toBe('1.5 KB');
        expect(formatSize(3 * 1024 * 1024)).toBe('3.0 MB');
    });
});

describe('formatLimit', () => {
    it('shows minutes when they are whole', () => {
        expect(formatLimit(0)).toBe('No limit');
        expect(formatLimit(120)).toBe('2 min');
        expect(formatLimit(45)).toBe('45 s');
    });
});

describe('statusVariant', () => {
    it('goes with the class of the status', () => {
        expect(statusVariant(101)).toBe('info');
        expect(statusVariant(204)).toBe('success');
        expect(statusVariant(304)).toBe('info');
        expect(statusVariant(404)).toBe('warning');
        expect(statusVariant(503)).toBe('danger');
    });
});

describe('dayOf', () => {
    const now = new Date(2026, 11, 11, 9).getTime();

    it('says Today and Yesterday', () => {
        expect(dayOf(new Date(2026, 11, 11, 0, 5).getTime(), now)).toBe('Today');
        expect(dayOf(new Date(2026, 11, 10, 23, 55).getTime(), now)).toBe('Yesterday');
    });

    it('gives a date for an older day', () => {
        expect(dayOf(new Date(2026, 11, 9).getTime(), now)).not.toMatch(/Today|Yesterday/);
    });
});

describe('plural', () => {
    it('adds an s to any count but one', () => {
        expect(plural(1, 'test')).toBe('1 test');
        expect(plural(0, 'test')).toBe('0 tests');
        expect(plural(3, 'request')).toBe('3 requests');
    });
});

describe('clock', () => {
    // 13:05:09 local time; the format follows the system's locale
    const at = new Date(2026, 0, 1, 13, 5, 9).getTime();

    it('shows the minute, and the second only when asked', () => {
        expect(clock(at)).toContain('05');
        expect(clock(at)).not.toContain('09');
        expect(clock(at, true)).toContain('09');
    });
});
