export const isMac = navigator.platform.startsWith('Mac');

/** A shortcut as shown on this platform. */
export const shortcut = (key: string) => (isMac ? `⌘ ${key}` : `Ctrl ${key}`);
