// Study tier: PLUMBING
//
// Entry point of the 3D page: draws the app into the empty #app element of space/index.html.
import { render } from "preact";
import { SpaceApp } from "./components/space/SpaceApp";

const target = document.getElementById("app");
if (target) render(<SpaceApp />, target);
