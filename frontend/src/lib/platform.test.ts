import {afterEach, describe, expect, it, vi} from 'vitest';

// platform.ts reads navigator once, as it loads, so each test sets the platform
// and then loads a fresh copy of it.
const loadOn = async (platform: string) => {
    vi.stubGlobal('navigator', {platform});
    vi.resetModules();
    return import('./platform');
};

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('shortcut', () => {
    it('shows ⌘ on macOS', async () => {
        const {isMac, shortcut} = await loadOn('MacIntel');
        expect(isMac).toBe(true);
        expect(shortcut('K')).toBe('⌘ K');
    });

    it('shows Ctrl on Windows and Linux', async () => {
        for (const platform of ['Win32', 'Linux x86_64']) {
            const {isMac, shortcut} = await loadOn(platform);
            expect(isMac).toBe(false);
            expect(shortcut('K')).toBe('Ctrl K');
        }
    });
});
