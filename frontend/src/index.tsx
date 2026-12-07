import {render} from "@solidjs/web";
import "./design-system";
import {App} from "./App";
import {loadSettings} from "./settings";

render(() => <App/>, document.getElementById('root')!);
loadSettings();

// No webview context menu: the app will provide its own. This leaves Wails'
// custom menus (--custom-contextmenu) working. While developing, Shift +
// right-click still opens the webview's menu, for Inspect Element.
document.addEventListener('contextmenu', (e) => {
    if (!(import.meta.env.DEV && e.shiftKey)) e.preventDefault();
});
