import {describe, expect, it} from 'vitest';
import {placeText, readPlace, requestPlace} from './savedPath';

describe('readPlace', () => {
    it('reads a collection and its folder', () => {
        expect(readPlace('shop/users')).toEqual({collection: 'shop', folder: 'users'});
    });

    it('gives no folder for a collection alone', () => {
        expect(readPlace('shop')).toEqual({collection: 'shop', folder: ''});
        expect(readPlace('')).toEqual({collection: '', folder: ''});
    });
});

describe('placeText', () => {
    it('writes what readPlace reads', () => {
        for (const place of ['shop', 'shop/users']) expect(placeText(readPlace(place))).toBe(place);
    });
});

describe('requestPlace', () => {
    it('finds the folder of a request in one', () => {
        expect(requestPlace('shop/users/list-users.yaml')).toEqual({collection: 'shop', folder: 'users'});
    });

    it('gives no folder to a request in none', () => {
        expect(requestPlace('shop/list-users.yaml')).toEqual({collection: 'shop', folder: ''});
    });
});
