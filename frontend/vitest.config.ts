import {defineConfig} from 'vitest/config';

// The tests are for the pure helpers in src/lib: plain functions, with no window,
// no Solid and no Go. They run in Node, without the app's Vite plugins.
export default defineConfig({
    test: {
        include: ['src/**/*.test.ts'],
        environment: 'node',
    },
});
