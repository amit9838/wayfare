import {For, Show} from "solid-js";
import {Scope, type Change, type Result} from "../../bindings/wayfare/internal/script";
import {ReadOnlyTable, StatusBadge} from "../design-system";
import {Menu} from "../menus";
import {active} from "../store";

const PASSED = 'Passed';
const FAILED = 'Failed';
const SKIPPED = 'Skipped';

/** Go sends an empty list as null. */
const testsOf = (result?: Result | null) => result?.tests ?? [];

/** The tests that were run, from both scripts. */
const ran = () => [...testsOf(active().preResult), ...testsOf(active().testResult)].filter((t) => !t.skipped);

/** What the tab of a response says it found, such as "3/4"; empty when no tests ran. */
export function testCount(): string {
    const tests = ran();
    return tests.length ? `${tests.filter((t) => t.passed).length}/${tests.length}` : '';
}

/** The tint of the count: red if any test failed or a script could not run, green if all passed. */
export function testStatus(): {tone: 'success' | 'danger'; label: string} | undefined {
    const tests = ran();
    if (active().preResult?.error || active().testResult?.error || tests.some((t) => !t.passed)) return {tone: 'danger', label: 'Tests failed'};
    return tests.length ? {tone: 'success', label: 'All tests passed'} : undefined;
}

const empty = 'm-auto text-faint';

const places: Partial<Record<Scope, string>> = {
    [Scope.ScopeEnvironment]: 'the environment',
    [Scope.ScopeCollection]: "the collection's variables",
    [Scope.ScopeGlobals]: 'the global variables',
};

const changeText = (c: Change) => (c.removed ? `Removed ${c.name} from ${places[c.scope] ?? c.scope}` : `Set ${c.name} in ${places[c.scope] ?? c.scope}`);

/** What one script found: its error, its tests, what it wrote to the console and the variables it changed. */
function Findings(props: {result: Result; title?: string}) {
    const tests = () => testsOf(props.result);
    const logs = () => props.result.logs ?? [];
    const changes = () => props.result.changes ?? [];
    const run = () => tests().filter((t) => !t.skipped);
    const failed = () => run().filter((t) => !t.passed).length;
    const skipped = () => tests().length - run().length;
    const summary = () => [
        failed() ? `${failed()} failed` : '',
        run().length - failed() ? `${run().length - failed()} passed` : '',
        skipped() ? `${skipped()} skipped` : '',
    ].filter(Boolean).join(', ');

    return (
        <section class="flex flex-col gap-3">
            <Show when={props.title}>
                <h3 class="type-body-strong text-foreground">{props.title}</h3>
            </Show>
            <Show when={props.result.error}>
                <div class="flex flex-col gap-1">
                    <StatusBadge tone="danger" label="Script error"/>
                    <p class="type-code text-muted break-words whitespace-pre-wrap select-text" data-menu={Menu.Text}>{props.result.error}</p>
                </div>
            </Show>
            <Show when={tests().length}>
                <Show when={run().length}>
                    <div role="status">
                        <StatusBadge tone={failed() ? 'danger' : 'success'} label={summary()}/>
                    </div>
                </Show>
                <ReadOnlyTable
                    headings={['Test', 'Result']}
                    rows={tests().map((t) => ({
                        name: t.name,
                        value: t.skipped ? SKIPPED : t.passed ? PASSED : FAILED,
                        status: t.skipped ? undefined : t.passed ? 'success' : 'danger',
                        note: t.error || undefined,
                    }))}
                    menu={Menu.Text}
                />
            </Show>
            <Show when={changes().length}>
                <div class="flex flex-col gap-1">
                    <h4 class="type-label text-muted">Variables the script changed</h4>
                    <ul class="flex list-disc flex-col gap-0.5 pl-5 text-muted select-text" data-menu={Menu.Text}>
                        <For each={changes()}>{(change) => <li>{changeText(change)}</li>}</For>
                    </ul>
                </div>
            </Show>
            <Show when={logs().length}>
                <div class="flex flex-col gap-1">
                    <h4 class="type-label text-muted">Console</h4>
                    <pre class="type-code text-muted break-words whitespace-pre-wrap" data-menu={Menu.Text}>{logs().join('\n')}</pre>
                </div>
            </Show>
        </section>
    );
}

/** Whether a script that ran has anything to show. */
const worthShowing = (result?: Result | null) =>
    !!result && !!(result.error || testsOf(result).length || (result.logs ?? []).length || (result.changes ?? []).length);

/** What the request's scripts found on the last send. */
export function ResponseTests() {
    const before = () => (worthShowing(active().preResult) ? active().preResult : undefined);
    const after = () => active().testResult ?? undefined;

    return (
        <Show
            when={before() || after()}
            fallback={
                <p class={empty}>
                    {active().sending || !(active().response || active().failure) ? 'Send the request to run its scripts.'
                        : active().tests.trim() || active().pre.trim() ? 'The scripts found nothing to show.'
                            : 'This request has no scripts. Write some on the Scripts tab.'}
                </p>
            }
        >
            <div class="flex flex-col gap-6">
                <Show when={before()}>{(result) => <Findings result={result()} title={after() ? 'Before request' : undefined}/>}</Show>
                <Show when={after()}>
                    {(result) => (
                        <>
                            <Findings result={result()} title={before() ? 'After response' : undefined}/>
                            <Show when={!testsOf(result()).length && !result().error}>
                                <p class={empty}>The script ran, but called no tests.</p>
                            </Show>
                        </>
                    )}
                </Show>
            </div>
        </Show>
    );
}
