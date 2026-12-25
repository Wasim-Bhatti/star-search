// Study tier: PLUMBING
//
// The one script on the About the data page (an external module script, which the site's security
// policy allows; an inline one it does not). It finds the empty credits box in the page, removes the
// "needs JavaScript" sentence, and draws the credits list there. Nothing else on the page uses script.
import { createRoot } from "react-dom/client";
import { Credits } from "./Credits";
import "./pages.css";

const target = document.getElementById("credits");
if (target) {
  target.textContent = "";
  createRoot(target).render(<Credits />);
}
