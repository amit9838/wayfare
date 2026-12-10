import {Breadcrumb} from "../../design-system";
import {active, destination, nameOf} from "../../store";

/** Where the active request is kept, or would be saved: its collection, its folder if any, and its name. */
export function RequestBreadcrumb() {
    const steps = () => {
        const request = active();
        // a path is collection/file or collection/folder/file
        const to = destination(request);
        const places = request.path?.split('/').slice(0, -1) ?? (to ? [to.collection, to.folder].filter(Boolean) : []);
        return [...places, nameOf(request)];
    };

    return <Breadcrumb steps={steps()} class="flex-none bg-pane px-3 pt-2"/>;
}
