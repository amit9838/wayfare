import {Window} from "@wailsio/runtime";
import {createSignal, onSettled} from "solid-js";

const button = 'focus-ring flex h-full w-[46px] items-center justify-center text-muted';

function Icon(props: {path: string}) {
    return (
        <svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d={props.path}/>
        </svg>
    );
}

const MINIMISE = 'M6 12h12';
const MAXIMISE = 'M6 6h12v12H6Z';
const RESTORE = 'M6 9h9v9H6ZM9 9V6h9v9h-3';
const CLOSE = 'M6 6l12 12M18 6 6 18';

/** Minimise, maximise and close, as the window has no frame to hold them. */
export function WindowControls() {
    const [maximised, setMaximised] = createSignal(false);

    onSettled(() => {
        // however the window changes size, by these or by the system, it is asked again
        const ask = () => void Window.IsMaximised().then(setMaximised);
        ask();
        window.addEventListener('resize', ask);
        return () => window.removeEventListener('resize', ask);
    });

    return (
        <div class="flex h-full flex-none [--wails-draggable:no-drag]">
            <button type="button" class={[button, 'hover:bg-selected hover:text-foreground']} aria-label="Minimise" title="Minimise" onClick={() => void Window.Minimise()}>
                <Icon path={MINIMISE}/>
            </button>
            <button
                type="button"
                class={[button, 'hover:bg-selected hover:text-foreground']}
                aria-label={maximised() ? 'Restore' : 'Maximise'}
                title={maximised() ? 'Restore' : 'Maximise'}
                onClick={() => void Window.ToggleMaximise()}
            >
                <Icon path={maximised() ? RESTORE : MAXIMISE}/>
            </button>
            <button type="button" class={[button, 'hover:bg-danger hover:text-ground']} aria-label="Close" title="Close" onClick={() => void Window.Close()}>
                <Icon path={CLOSE}/>
            </button>
        </div>
    );
}
