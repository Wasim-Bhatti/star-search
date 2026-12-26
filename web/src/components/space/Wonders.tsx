// Study tier: SUPPORTING
//
// "Did you know?" on the card: one fact at a time with its source, how many of the known wonders
// you have found, and a button that takes you to one you have not seen.
//
// Approach and trade-offs:
//   One fact and not a list: a list is read once and a surprise is asked for again. The sentence a
//   fact rests on is one press away, so a doubt can be settled here. What you have found is kept
//   in this browser alone and is sent nowhere; where a browser forbids that, the count starts again
//   with each visit.
import { useEffect, useState } from "react";
import { PillButton } from "../frame";
import { pageOf, type Stories, type Story } from "../../lib/space/stories";

const KEPT = "star-search-found";
/** Reads the names found earlier; only names we know count, so an old or altered list does no harm. */
export function readFound(kept: string | null, stories: Stories): ReadonlySet<string> {
  try {
    const list: unknown = JSON.parse(kept ?? "[]");
    return new Set(Array.isArray(list) ? list.filter((n): n is string => typeof n === "string" && stories.has(n)) : []);
  } catch {
    return new Set(); // not a list: start again
  }
}
const kept = (): Storage | null => {
  try {
    return localStorage;
  } catch {
    return null; // forbidden by the browser's settings
  }
};
const DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

type Props = { readonly name: string; readonly stories: Stories; readonly counted: string | null; /** True when you are there, and not only pointing at it. */ readonly here: boolean; readonly onNext: (found: ReadonlySet<string>) => void };
export function Wonders({ name, stories, counted, here, onNext }: Props) {
  const story = stories.get(name) ?? null;
  const [at, setAt] = useState(0);
  const [found, setFound] = useState(() => readFound(kept()?.getItem(KEPT) ?? null, stories));
  useEffect(() => {
    if (!here || story === null || found.has(name)) return;
    const now = new Set([...found, name]);
    setFound(now);
    try {
      kept()?.setItem(KEPT, JSON.stringify([...now]));
    } catch {
      // why nothing: the space is full or forbidden, and the count is only for fun.
    }
  }, [here, story, name, found]);
  const facts = [...(story?.facts ?? []), ...(counted === null ? [] : [{ says: counted, quote: "" }])];
  if (facts.length === 0) return null;
  const fact = facts[at % facts.length];
  return (
    <section className="space__fact" aria-label="Did you know?">
      <h3>Did you know?</h3>
      <p>{fact.says}</p>
      {story !== null && fact.quote !== "" ? <Cite story={story} quote={fact.quote} /> : <p className="space__cite">Counted on our own map.</p>}
      <div className="space__acts">
        {facts.length > 1 ? <PillButton onClick={() => setAt(at + 1)}>Another fact</PillButton> : null}
        <PillButton onClick={() => onNext(found)}>Next wonder</PillButton>
      </div>
      <p className="space__cite">You have found {found.size} of {stories.size} wonders.</p>
    </section>
  );
}

function Cite({ story, quote }: { story: Story; quote: string }) {
  return (
    <details className="space__cite">
      <summary>Source: Wikipedia, {story.page}</summary>
      <blockquote>{quote}</blockquote>
      <a href={pageOf(story)} target="_blank" rel="noopener noreferrer">Read the article</a>, as it was on {DAY.format(new Date(story.read))}. Its text is under the licence CC BY-SA 4.0.
    </details>
  );
}
