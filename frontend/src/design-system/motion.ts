// Motion is off when the system asks for less of it, or the user turns it off.
// theme.css reads the same attribute, so motion-safe: and motion-reduce: follow both.
const OFF = 'off';

export function setMotion(on: boolean) {
    document.documentElement.dataset.motion = on ? 'on' : OFF;
}

const still = () => document.documentElement.dataset.motion === OFF || matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Grow a block just shown from nothing to its height. */
export function expand(element: Element) {
    if (still()) return;
    const token = getComputedStyle(element).getPropertyValue('--motion').trim();
    const duration = parseFloat(token) * (token.endsWith('ms') ? 1 : 1000);
    const height = `${element.getBoundingClientRect().height}px`;
    element.animate(
        [{height: '0px', opacity: 0, overflow: 'hidden'}, {height, opacity: 1, overflow: 'hidden'}],
        {duration, easing: 'ease-out'},
    );
}
