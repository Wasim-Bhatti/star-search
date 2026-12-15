// Study tier: PLUMBING
//
// What picking offers to other packages (F3 uses it; F8's keyboard paths build on it):
//
//   import { Picker } from "../../lib/pick";
//   const picker = new Picker(controls, stars.rows);      // controls: the map's `MapControls`
//   const row = picker.at(x, y);                           // x, y in pixels from the map's top left; -1 for none
//
// The rule, in one sentence: the star under the pointer is the one whose drawn place is nearest
// to it, if that is within 22 pixels; an exact tie goes to the first in the catalogue.
export { PICK_RADIUS_PX, PickGrid, bruteForceNearest } from "./grid";
export { Picker } from "./picker";
