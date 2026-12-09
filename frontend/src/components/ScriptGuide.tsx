import {For, Show} from "solid-js";
import {Code, Modal} from "../design-system";

type Entry = [code: string, what: string];

const response: Entry[] = [
    ['response.status', 'The status code, such as 200.'],
    ['response.statusText', 'The words after it, such as "OK".'],
    ['response.headers.get(name)', 'A header\'s value, whatever the case of its name. undefined if there is none.'],
    ['response.body', 'The body as text.'],
    ['response.json()', 'The body read as JSON. A test that calls it on anything else fails.'],
    ['response.time', 'Milliseconds from the start until the body was read.'],
    ['response.size', 'The body\'s length in bytes.'],
];

const checks: Entry[] = [
    ['expect(response.status).toBe(200)', 'Is exactly this value.'],
    ['expect(user).toEqual({id: 1})', 'Has the same contents, for objects and arrays.'],
    ['expect(response.body).toContain("ok")', 'A text or an array that holds it.'],
    ['expect(user.email).toMatch("@")', 'A text that matches a regular expression.'],
    ['expect(user).toHaveProperty("address.city")', 'Has the property; a dot reaches inside.'],
    ['expect(response.time).toBeLessThan(500)', 'Is less than the number.'],
    ['expect(user.age).toBeGreaterThan(17)', 'Is more than the number.'],
    ['expect(response.status).not.toBe(404)', 'Put .not before a check to expect the opposite.'],
];

const quickStart = `test('status is 200', () => {
  expect(response.status).toBe(200);
});`;

const recipes: {title: string; code: string}[] = [
    {
        title: 'Check a field in a JSON body',
        code: `test('returns the user', () => {
  const user = response.json();
  expect(user.id).toBe(1);
  expect(user).toHaveProperty('address.city');
});`,
    },
    {
        title: 'Check a header',
        code: `test('is JSON', () => {
  expect(response.headers.get('content-type')).toContain('json');
});`,
    },
    {
        title: 'Check how fast it was',
        code: `test('answers within half a second', () => {
  expect(response.time).toBeLessThan(500);
});`,
    },
];

const notes = [
    <>The script runs after every response. Each result is on the response's Tests tab.</>,
    <>A test passes unless its function throws. A failed check throws, so the first failed check in a test ends that test.</>,
    <><Code code="console.log(...)"/> lines are shown under the results.</>,
    <>A script can only read the response. It has no network and no files, and it is stopped after 5 seconds.</>,
    <>Tests run one after another and cannot wait for anything: promises and <Code code="await"/> are not supported.</>,
    <>The script is saved with the request. It is not kept in history, and not exported to Postman.</>,
];

const heading = 'type-body-strong text-foreground';

function Table(props: {headings: [string, string]; rows: Entry[]}) {
    return (
        <table class="w-full border-collapse text-left">
            <thead>
                <tr>
                    <th class="h-7 border-b border-border pr-4 type-label text-muted">{props.headings[0]}</th>
                    <th class="h-7 border-b border-border type-label text-muted">{props.headings[1]}</th>
                </tr>
            </thead>
            <tbody>
                <For each={props.rows}>
                    {(row) => (
                        <tr class="border-b border-border last:border-b-0">
                            <td class="py-1.5 pr-4 align-top break-words"><Code code={row[0]}/></td>
                            <td class="py-1.5 align-top text-muted">{row[1]}</td>
                        </tr>
                    )}
                </For>
            </tbody>
        </table>
    );
}

/** A short guide to what a test script can use. */
export function ScriptGuide(props: {open: boolean; onClose: () => void}) {
    return (
        <Modal title="Writing tests" size="lg" open={props.open} onClose={props.onClose}>
            <Show when={props.open}>
                <div class="flex max-h-[70vh] flex-col gap-6 overflow-y-auto p-4 select-text">
                    <section class="flex flex-col gap-2">
                        <h3 class={heading}>Quick start</h3>
                        <p class="text-muted">
                            Describe what a good response looks like. Each <Code code="test"/> has a name and a function that checks the <Code code="response"/>.
                        </p>
                        <Code block code={quickStart}/>
                    </section>

                    <section class="flex flex-col gap-2">
                        <h3 class={heading}>The response</h3>
                        <Table headings={['Use', 'What it gives']} rows={response}/>
                    </section>

                    <section class="flex flex-col gap-2">
                        <h3 class={heading}>Checks</h3>
                        <p class="text-muted">Pass any value to <Code code="expect(...)"/>, then say what it should be.</p>
                        <Table headings={['Example', 'It passes when the value']} rows={checks}/>
                    </section>

                    <section class="flex flex-col gap-3">
                        <h3 class={heading}>Common checks</h3>
                        <For each={recipes}>
                            {(recipe) => (
                                <div class="flex flex-col gap-1.5">
                                    <p class="text-muted">{recipe.title}</p>
                                    <Code block code={recipe.code}/>
                                </div>
                            )}
                        </For>
                    </section>

                    <section class="flex flex-col gap-2">
                        <h3 class={heading}>Good to know</h3>
                        <ul class="flex list-disc flex-col gap-1 pl-5 text-muted">
                            <For each={notes}>{(note) => <li>{note}</li>}</For>
                        </ul>
                    </section>
                </div>
            </Show>
        </Modal>
    );
}
