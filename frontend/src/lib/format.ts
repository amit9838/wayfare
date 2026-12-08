export const formatTime = (ms: number) =>
    ms >= 1000 ? `${(ms / 1000).toFixed(2)} s` : `${ms < 10 ? ms.toFixed(1) : Math.round(ms)} ms`;

/** A part of a send, in whole milliseconds so that a column of them lines up. */
export const formatPhase = (ms: number) =>
    ms < 1 ? '<1 ms' : ms < 1000 ? `${Math.round(ms)} ms` : formatTime(ms);

export function formatSize(bytes: number) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** A time limit in seconds, as it is offered and shown. */
export const formatLimit = (seconds: number) =>
    seconds === 0 ? 'No limit' : seconds % 60 === 0 ? `${seconds / 60} min` : `${seconds} s`;
