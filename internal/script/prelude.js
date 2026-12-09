// Runs before every script: what it can use besides test().
// __response and __log are handed in by Go.
(function (global) {
    function show(value) {
        if (typeof value === 'string') return value;
        try {
            const text = JSON.stringify(value);
            return text === undefined ? String(value) : text;
        } catch (e) {
            return String(value);
        }
    }

    function same(a, b) {
        if (a === b) return true;
        if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
        if (Array.isArray(a) !== Array.isArray(b)) return false;
        const keys = Object.keys(a);
        if (keys.length !== Object.keys(b).length) return false;
        return keys.every((key) => Object.prototype.hasOwnProperty.call(b, key) && same(a[key], b[key]));
    }

    function has(value, path) {
        let at = value;
        for (const part of String(path).split('.')) {
            if (at === null || at === undefined || !(part in Object(at))) return false;
            at = at[part];
        }
        return true;
    }

    function expect(actual, negated) {
        // check(ok, what) throws when the answer is not the one asked for
        function check(ok, what) {
            if (ok === negated) {
                throw new Error('Expected ' + show(actual) + (negated ? ' not ' : ' ') + what);
            }
        }
        const matchers = {
            toBe: (expected) => check(Object.is(actual, expected), 'to be ' + show(expected)),
            toEqual: (expected) => check(same(actual, expected), 'to equal ' + show(expected)),
            toContain: (item) => check(actual !== null && actual !== undefined && typeof actual.indexOf === 'function' && actual.indexOf(item) !== -1, 'to contain ' + show(item)),
            toMatch: (pattern) => check(new RegExp(pattern).test(String(actual)), 'to match ' + String(pattern)),
            toBeGreaterThan: (n) => check(actual > n, 'to be greater than ' + n),
            toBeLessThan: (n) => check(actual < n, 'to be less than ' + n),
            toHaveProperty: (path) => check(has(actual, path), 'to have the property ' + path),
        };
        return matchers;
    }

    global.expect = (actual) => {
        const matchers = expect(actual, false);
        matchers.not = expect(actual, true);
        return matchers;
    };

    global.console = {log: (...args) => __log(args.map(show).join(' '))};

    const headers = __response.headers;
    global.response = {
        status: __response.status,
        statusText: __response.statusText,
        body: __response.body,
        time: __response.time,
        size: __response.size,
        headers: {get: (name) => headers[String(name).toLowerCase()]},
        json: () => JSON.parse(__response.body),
    };
})(globalThis);
