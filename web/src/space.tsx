// Study tier: PLUMBING
//
// Entry point of the 3D page: draws the app into the empty #app element of index.html.
import { createRoot } from "react-dom/client";
import { SpaceApp } from "./components/space/SpaceApp";

const target = document.getElementById("app");
if (target) createRoot(target).render(<SpaceApp />);
