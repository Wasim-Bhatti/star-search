// Study tier: SUPPORTING
//
// The surprise on the card: one fact at a time with its source, and which of your finds this is.
//
// Approach and trade-offs:
//   One fact and not a list: a list is read once and a surprise is asked for again. The sentence a
//   fact rests on is one press away, so a doubt can be settled here. What nobody has written about still
//   gets a fact: its place in the ranking on our own map.
import { useState } from "react";
import { pageOf, type Stories, type Story } from "../../lib/space/stories";

const DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

type Props = { readonly name: string; readonly stories: Stories; readonly counted: string | null; /** The story of a thing whose papers stand under "Sources", such as a quasar. */ readonly told: string | null; /** Which of your finds it is, counted from 0; -1 for none. */ readonly nth: number; readonly all: number };
export function Wonders({ name, stories, counted, told, nth, all }: Props) {
  const story = stories.get(name) ?? null;
  const [at, setAt] = useState(0);
  const facts = [...(story?.facts ?? []), ...(told === null ? [] : [{ says: told, quote: "" }]), ...(counted === null ? [] : [{ says: counted, quote: "" }])];
  const find = nth < 0 ? null : <p className="space__find">Your find number {nth + 1} of {all} wonders.</p>;
  if (facts.length === 0) return find;
  const fact = facts[at % facts.length];
  return (
    <section className="space__fact" aria-label="Did you know?">
      <p key={at}>{fact.says}</p>
      <div className="space__cite">
        {story !== null && fact.quote !== "" ? <Cite story={story} quote={fact.quote} /> : <span>{fact.says === told ? "Its papers stand under Sources." : "Counted on our own map."}</span>}
        {facts.length > 1 ? <button type="button" onClick={() => setAt(at + 1)}>Another fact</button> : null}
      </div>
      {find}
    </section>
  );
}

export function Cite({ story, quote }: { story: Pick<Story, "page" | "read">; quote: string }) {
  return (
    <details>
      <summary>Source: Wikipedia</summary>
      <blockquote>{quote}</blockquote>
      <a href={pageOf(story)} target="_blank" rel="noopener noreferrer">Read "{story.page}"</a>, as it was on {DAY.format(new Date(story.read))}. Its text is under the licence CC BY-SA 4.0.
    </details>
  );
}
