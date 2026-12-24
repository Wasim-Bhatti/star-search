// Study tier: PLUMBING
//
// The search field's inside: the box to type in and the list of answers under it. It follows
// the accessible "combobox" pattern: the cursor stays in the box, the up and down arrows move
// through the answers, Enter takes one, Escape closes the list.
import { useEffect, useId, useRef, useState } from "preact/hooks";
import { find, type Entry } from "../../lib/search";
import { Icon } from "../frame/Icon";
import "./search.css";

type Props = {
  /** Makes the list to look through. Called once, when the visitor first comes to the box. */
  load: () => Promise<readonly Entry[]>;
  onChoose: (entry: Entry) => void;
};

export function SearchBox({ load, onChoose }: Props) {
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

  const begin = () => {
    if (asked.current) return;
    asked.current = wanted.current = true;
    const mine = load;
    load().then((list) => mine === latest.current && setEntries(list), () => {
      if (mine !== latest.current) return;
      asked.current = false; // coming back to the box tries again
      setFailed(true);
    });
  };
  useEffect(() => {
    asked.current = false;
    setEntries(null);
    setFailed(false);
    // why: the list grows as more of the page's data arrives. Somebody already typing must get the new one.
    if (wanted.current) begin();
  }, [load]);

  const results = open && entries !== null ? find(entries, text) : [];
  const take = (e: Entry | undefined) => {
    if (e === undefined) return;
    setText("");
    setOpen(false);
    input.current?.blur();
    const field = input.current?.closest<HTMLElement>("[popover]");
    if (field?.matches(":popover-open")) field.hidePopover();
    onChoose(e);
  };
  const onKeyDown = (e: KeyboardEvent) => {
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
  const message = !typed ? "" : failed ? "The names could not be loaded." : entries === null ? "Loading the names" : results.length === 0 ? "Nothing here has that name." : "";
  // Preact's types ask for a `list` attribute with this role, which the pattern does not use.
  const combobox = {
    role: "combobox", "aria-expanded": results.length > 0, "aria-controls": `${id}-list`, "aria-autocomplete": "list",
    ...(results.length > 0 ? { "aria-activedescendant": `${id}-${at}` } : {}),
  } as Record<string, unknown>;
  return (
    <>
      <Icon name="search" />
      <input
        ref={input}
        class="search__input"
        type="search"
        name="star"
        placeholder="Find a star, cluster or galaxy"
        aria-label="Find a star, cluster or galaxy by name or number"
        autocomplete="off"
        spellcheck={false}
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
      <div class="answers" hidden={!typed} onPointerDown={(e) => e.preventDefault() /* keep the cursor in the box */}>
        <ul id={`${id}-list`} class="answers__list" role="listbox" aria-label="Answers" hidden={results.length === 0}>
          {results.map((r, i) => (
            <li key={`${r.target.kind}-${r.label}-${i}`} id={`${id}-${i}`} class="answers__item" role="option" aria-selected={i === at} onClick={() => take(r)} onPointerMove={() => setAt(i)}>
              <span class="answers__label">{r.label}</span>
              <span class="answers__note">{r.note}</span>
            </li>
          ))}
        </ul>
        <p class="answers__message" role="status" hidden={message === ""}>
          {message}
        </p>
      </div>
    </>
  );
}
