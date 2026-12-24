// Study tier: PLUMBING
//
// Entry point: draws the app into the empty #app element of map/index.html.
import { render } from "preact";
import { App } from "./app/App";

const target = document.getElementById("app");
if (target) render(<App />, target);
