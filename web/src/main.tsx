// Study tier: PLUMBING
//
// Entry point: draws the app into the empty #app element of map/index.html.
import { createRoot } from "react-dom/client";
import { App } from "./app/App";

const target = document.getElementById("app");
if (target) createRoot(target).render(<App />);
