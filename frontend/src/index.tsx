import {render} from "@solidjs/web";
import "./design-system";
import {App} from "./App";
import {loadSettings} from "./settings";

render(() => <App/>, document.getElementById('root')!);
loadSettings();
