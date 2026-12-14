// Study tier: PLUMBING
//
// Entry point: draws the app into the empty #app element of index.html.
import { render } from "preact";
import { App } from "./app/App";

const target = document.getElementById("app");
if (target) render(<App />, target);
