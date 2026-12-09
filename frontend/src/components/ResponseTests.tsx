import {Show} from "solid-js";
import {ReadOnlyTable, StatusBadge} from "../design-system";
import {Menu} from "../menus";
import {active} from "../store";

const PASSED = 'Passed';
const FAILED = 'Failed';

/** What the tab of a response says it found, such as "3/4" when some failed; empty when none ran or all passed. */
export function testCount(): string {
    const tests = active().testResult?.tests ?? [];
    const passed = tests.filter((t) => t.passed).length;
    // when all passed, the green dot says so
    return tests.length && passed < tests.length ? `${passed}/${tests.length}` : '';
}

/** The dot on the tab: red if any test failed, or the script could not run, and green if all passed. */
export function testStatus(): {tone: 'success' | 'danger'; label: string} | undefined {
    const result = active().testResult;
    if (!result) return undefined;
    const tests = result.tests ?? [];
    if (result.error || tests.some((t) => !t.passed)) return {tone: 'danger', label: 'Tests failed'};
    return tests.length ? {tone: 'success', label: 'All tests passed'} : undefined;
}

const empty = 'm-auto text-faint';

/** What the request's script found on the last response. */
export function ResponseTests() {
    return (
        <Show
            when={active().testResult}
            fallback={
                <p class={empty}>
                    {active().sending || !active().response ? 'Send the request to run its tests.'
                        : active().tests.trim() ? 'Running the tests…'
                            : 'This request has no tests. Write some on the Scripts tab.'}
                </p>
            }
        >
            {(result) => {
                // Go sends an empty list as null
                const tests = () => result().tests ?? [];
                const logs = () => result().logs ?? [];
                const failed = () => tests().filter((t) => !t.passed).length;
                return (
                    <div class="flex flex-col gap-3">
                        <Show when={result().error}>
                            <div class="flex flex-col gap-1">
                                <StatusBadge tone="danger" label="Script error"/>
                                <p class="type-code text-muted break-words whitespace-pre-wrap select-text" data-menu={Menu.Text}>{result().error}</p>
                            </div>
                        </Show>
                        <Show when={tests().length}>
                            <div role="status">
                                <StatusBadge
                                    tone={failed() ? 'danger' : 'success'}
                                    label={failed() ? `${failed()} failed, ${tests().length - failed()} passed` : `${tests().length} passed`}
                                />
                            </div>
                            <ReadOnlyTable
                                headings={['Test', 'Result']}
                                rows={tests().map((t) => ({name: t.name, value: t.passed ? PASSED : FAILED, status: t.passed ? 'success' : 'danger', note: t.error || undefined}))}
                                menu={Menu.Text}
                            />
                        </Show>
                        <Show when={!tests().length && !result().error}>
                            <p class={empty}>The script ran, but called test() no times.</p>
                        </Show>
                        <Show when={logs().length}>
                            <div class="flex flex-col gap-1">
                                <h3 class="type-label text-muted">Console</h3>
                                <pre class="type-code text-muted break-words whitespace-pre-wrap" data-menu={Menu.Text}>{logs().join('\n')}</pre>
                            </div>
                        </Show>
                    </div>
                );
            }}
        </Show>
    );
}
