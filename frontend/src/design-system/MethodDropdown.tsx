import {Dropdown} from "./Dropdown";
import {METHODS, methodColor, type Method} from "./method";

const options = METHODS.map((value) => ({value, class: `type-code font-semibold ${methodColor[value]}`}));

/** The button and each option take the colour of their method. */
export function MethodDropdown(props: {value: Method; onChange: (method: Method) => void; joined?: boolean; class?: string}) {
    return (
        <Dropdown
            label="Method"
            class={props.class}
            joined={props.joined}
            buttonClass={props.joined ? undefined : 'bg-raised'}
            value={props.value}
            options={options}
            onChange={props.onChange}
        />
    );
}
