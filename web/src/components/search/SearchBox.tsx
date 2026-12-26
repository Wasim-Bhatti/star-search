// Study tier: PLUMBING
//
// The search field's inside: the box to type in and the list of answers under it. It follows
// the accessible "combobox" pattern: the cursor stays in the box, the up and down arrows move
// through the answers, Enter takes one, Escape closes the list.
import { useEffect, useId, useRef, useState } from "react";
import { find, type Entry } from "../../lib/search";
import { Icon } from "../frame/Icon";
import "./search.css";

type Key = import("react").KeyboardEvent;

type Props = {
  /** Makes the list to look through. Called once, when the visitor first comes to the box. */
  load: () => Promise<readonly Entry[]>;
  onChoose: (entry: Entry) => void;
  /** Answers what is too long a list to load for every search, such as catalogue numbers. "wait" while it is on its way. */
  beyond?: (text: string) => Entry | "wait" | null;
};

export function SearchBox({ load, onChoose, beyond }: Props) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [entries, setEntries] = useState<readonly Entry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const asked = useRef(false);
  const wanted = useRef(false);
  const latest = useRef(load);
  latest.current = load;
  // Which load was asked for last, and which one the list on show came from.
  const turn = useRef(0);
  const shown = useRef(0);

  const begin = () => {
    if (asked.current) return;
    asked.current = wanted.current = true;
    const mine = load;
    const my = ++turn.current;
    load().then((list) => {
      if (my < shown.current) return; // a fuller list is here already
      shown.current = my;
      setEntries(list);
    }, () => {
      if (mine !== latest.current) return;
      asked.current = false; // coming back to the box tries again
      setFailed(true);
    });
  };
  useEffect(() => {
    asked.current = false;
    setFailed(false);
    // why: the list grows as more of the page's data arrives. Somebody already typing must get the new one,
    // and keeps the old one until then: thrown away each time, it left a slow machine without an answer.
    if (wanted.current) begin();
  }, [load]);

  const known = open && entries !== null ? find(entries, text) : [];
  // why first: "PGC 14993" is a whole number, and must not lead to PGC 149937, whose name begins with it.
  const more = open ? (beyond?.(text) ?? null) : null;
  const results = more === null ? known : more === "wait" ? [] : [more, ...known.filter((e) => e.label !== more.label)].slice(0, 8);
  const take = (e: Entry | undefined) => {
    if (e === undefined) return;
    setText("");
    setOpen(false);
    input.current?.blur();
    const field = input.current?.closest<HTMLElement>("[popover]");
    if (field?.matches(":popover-open")) field.hidePopover();
    onChoose(e);
  };
  const onKeyDown = (e: Key) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (results.length > 0) setAt((i) => (i + (e.key === "ArrowDown" ? 1 : results.length - 1)) % results.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      take(results[at]);
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      setOpen(false);
    }
  };

  const typed = open && text.trim() !== "";
  const message = !typed ? "" : entries === null && failed ? "The names could not be loaded." : entries === null || more === "wait" ? "Loading the names" : results.length === 0 ? "Nothing here has that name." : "";
  // React's types ask for a `list` attribute with this role, which the pattern does not use.
  const combobox = {
    role: "combobox", "aria-expanded": results.length > 0, "aria-controls": `${id}-list`, "aria-autocomplete": "list",
    ...(results.length > 0 ? { "aria-activedescendant": `${id}-${at}` } : {}),
  } as Record<string, unknown>;
  return (
    <>
      <Icon name="search" />
      <input
        ref={input}
        className="search__input"
        type="search"
        name="star"
        placeholder="Find a star, cluster or galaxy"
        aria-label="Find a star, cluster or galaxy by name or number"
        autoComplete="off"
        spellCheck={false}
        {...combobox}
        value={text}
        maxLength={80}
        onFocus={begin}
        onInput={(e) => {
          setText(e.currentTarget.value);
          setOpen(true);
          setAt(0);
        }}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      <div className="answers" hidden={!typed} onPointerDown={(e) => e.preventDefault() /* keep the cursor in the box */}>
        <ul id={`${id}-list`} className="answers__list" role="listbox" aria-label="Answers" hidden={results.length === 0}>
          {results.map((r, i) => (
            <li key={`${r.target.kind}-${r.label}-${i}`} id={`${id}-${i}`} className="answers__item" role="option" aria-selected={i === at} onClick={() => take(r)} onPointerMove={() => setAt(i)}>
              <span className="answers__label">{r.label}</span>
              <span className="answers__note">{r.note}</span>
            </li>
          ))}
        </ul>
        <p className="answers__message" role="status" hidden={message === ""}>
          {message}
        </p>
      </div>
    </>
  );
}
