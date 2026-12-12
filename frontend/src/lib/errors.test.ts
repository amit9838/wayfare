import {describe, expect, it} from 'vitest';
import {errorText} from './errors';

describe('errorText', () => {
    it('gives an Error its message alone, without "Error:"', () => {
        expect(errorText(new Error('the file is larger than 50 MB'))).toBe('the file is larger than 50 MB');
    });

    it('shows anything else as it is', () => {
        expect(errorText('the environment is gone')).toBe('the environment is gone');
        expect(errorText(42)).toBe('42');
        expect(errorText(undefined)).toBe('undefined');
    });
});
