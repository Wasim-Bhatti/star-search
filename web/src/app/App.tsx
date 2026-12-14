// Study tier: PLUMBING
//
// The app: the frame, with a slot for each later package. A package that replaces its
// placeholder folder (for example `components/map`) asks F0 to add it here; no other
// package edits this file.
import { Frame, Tag } from "../components/frame";

// Until the data adapter (F1) loads real files, everything on screen is an example.
const showingFixtures = true;

export function App() {
  return <Frame tag={showingFixtures ? <Tag>Illustrative</Tag> : null} />;
}
