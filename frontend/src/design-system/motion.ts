/** Grow a block just shown from nothing to its height. */
export function expand(element: Element) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const token = getComputedStyle(element).getPropertyValue('--motion').trim();
    const duration = parseFloat(token) * (token.endsWith('ms') ? 1 : 1000);
    const height = `${element.getBoundingClientRect().height}px`;
    element.animate(
        [{height: '0px', opacity: 0, overflow: 'hidden'}, {height, opacity: 1, overflow: 'hidden'}],
        {duration, easing: 'ease-out'},
    );
}
