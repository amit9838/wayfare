// A response's HTML drawn as a page. It comes from a server nobody here controls,
// so it gets no scripts, nowhere to go, and nothing from anyone but that server.

/** Styles, images and fonts may come from the server that answered, and no other. */
const policyFor = (origin: string) =>
    `default-src 'none'; style-src 'unsafe-inline' ${origin}; img-src data: ${origin}; font-src data: ${origin}`;
// A page expects the light colours, whichever theme the app has.
const SCHEME = ':root { color-scheme: light; }';

/** The page without its ways out, and with the policy ahead of everything. */
function sealed(html: string, url: string) {
    // DOMParser runs nothing and loads nothing.
    const page = new DOMParser().parseFromString(html, 'text/html');
    for (const own of page.querySelectorAll('meta[http-equiv], base')) own.remove();
    for (const link of page.querySelectorAll('a, area')) {
        link.removeAttribute('href');
        link.removeAttribute('xlink:href');
    }
    const policy = page.createElement('meta');
    policy.httpEquiv = 'Content-Security-Policy';
    policy.content = policyFor(new URL(url).origin);
    // so that the page's relative addresses lead to its server
    const base = page.createElement('base');
    base.href = url;
    const scheme = page.createElement('style');
    scheme.textContent = SCHEME;
    page.head.prepend(policy, base, scheme);
    return `<!doctype html>${page.documentElement.outerHTML}`;
}

export function HtmlPreview(props: {html: string; url: string}) {
    // An empty sandbox allows nothing: no scripts, forms, pop-ups or access to the app.
    // The white is behind the frame, not in the page, so a page's own background fills it.
    return <iframe class="block size-full border-0" style={{background: 'white'}} title="Response preview" sandbox="" srcdoc={sealed(props.html, props.url)}/>;
}
