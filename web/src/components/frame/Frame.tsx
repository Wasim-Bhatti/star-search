// Study tier: PLUMBING
//
// The frame around the map: the top bar, the map area, two empty bottom-bar slots and an
// optional panel. The search field and the two links fold into buttons on narrow screens
// using the browser's own popover feature, so they need no script of ours.
import type { ComponentChildren } from "preact";
import { RoundButton } from "./Buttons";
import { Icon } from "./Icon";

// Preact's types do not know the popover attributes yet, so they go in as plain objects.
const popover = { popover: "auto" } as Record<string, string>;
const target = (id: string) => ({ popovertarget: id }) as Record<string, string>;

type FrameProps = {
  /** The "Illustrative" tag, shown while example data is loaded. */
  tag?: ComponentChildren;
  /** The map. */
  children?: ComponentChildren;
  /** Fills the bottom bar's left slot (the arrangement switch). */
  bottomStart?: ComponentChildren;
  /** Fills the bottom bar's right slot (hold still, zoom). */
  bottomEnd?: ComponentChildren;
  /** A `Panel`. When given and open, set `panelOpen` so the map makes room. */
  panel?: ComponentChildren;
  panelOpen?: boolean;
};

export function Frame({ tag, children, bottomStart, bottomEnd, panel, panelOpen }: FrameProps) {
  return (
    <div class="frame" data-panel={panelOpen ? "open" : "closed"}>
      <div class="stage">
        <header class="topbar">
          <h1 class="name">Star Search</h1>
          <div class="search" role="search">
            <RoundButton class="search__open" label="Find a star" {...target("search-field")}>
              <Icon name="search" />
            </RoundButton>
            <div
              id="search-field"
              class="search__field"
              onToggle={(e) => {
                // When the field opens as a popover, put the cursor in it.
                if ((e as ToggleEvent).newState === "open") {
                  e.currentTarget.querySelector("input")?.focus();
                }
              }}
              {...popover}
            >
              <Icon name="search" />
              <input
                class="search__input"
                type="search"
                name="star"
                placeholder="Find a star by name or number"
                aria-label="Find a star by name or number"
                autocomplete="off"
                spellcheck={false}
              />
            </div>
          </div>
          <div class="topbar__end">
            <nav class="links" aria-label="More about Star Search">
              <RoundButton class="links__open" label="More about Star Search" {...target("links-list")}>
                <Icon name="menu" />
              </RoundButton>
              <div id="links-list" class="links__list" {...popover}>
                <a href="/how-it-works">How it works</a>
                <a href="/about-the-data">About the data</a>
              </div>
            </nav>
            {tag}
          </div>
        </header>
        <main id="map" class="stage__map">
          {children}
        </main>
        <div class="bottombar">
          <div class="bottombar__start">{bottomStart}</div>
          <div class="bottombar__end">{bottomEnd}</div>
        </div>
      </div>
      {panel}
    </div>
  );
}
