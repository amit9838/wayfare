import {render} from "@solidjs/web";
import "./design-system";
import {App} from "./App";
import {loadCollections} from "./collections";
import {loadEnvironments} from "./environments";
import {listenForMenus} from "./menus";
import {loadSettings} from "./settings";

render(() => <App/>, document.getElementById('root')!);
loadSettings();
loadCollections();
loadEnvironments();
listenForMenus();
