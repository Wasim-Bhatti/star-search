// Study tier: PLUMBING
//
// The frame around the map: the top bar, the map area, two empty bottom-bar slots and an
// optional panel. The search field and the two links fold into buttons on narrow screens
// using the browser's own popover feature, so they need no script of ours.
import type { ReactNode } from "react";
import { RoundButton } from "./Buttons";
import { Icon } from "./Icon";

// React's types do not know the popover attributes yet, so they go in as plain objects.
const popover = { popover: "auto" } as Record<string, string>;
const target = (id: string) => ({ popoverTarget: id }) as Record<string, string>;

type FrameProps = {
  /** What goes inside the search field (`components/search`). */
  search?: ReactNode;
  /** The "Illustrative" tag, shown while example data is loaded. */
  tag?: ReactNode;
  /** The map. */
  children?: ReactNode;
  /** Buttons beside the search, such as the filter's. */
  tools?: ReactNode;
  /** Fills the bottom bar's left slot (the arrangement switch). */
  bottomStart?: ReactNode;
  /** Fills the bottom bar's right slot (hold still, zoom). */
  bottomEnd?: ReactNode;
  /** A `Panel`. When given and open, set `panelOpen` so the map makes room. */
  panel?: ReactNode;
  panelOpen?: boolean;
};

export function Frame({ search, tools, tag, children, bottomStart, bottomEnd, panel, panelOpen }: FrameProps) {
  return (
    <div className="frame" data-panel={panelOpen ? "open" : "closed"}>
      <div className="stage">
        <header className="topbar">
          <h1 className="name">Star Search</h1>
          <div className="search" role="search">
            <RoundButton className="search__open" label="Find a star" {...target("search-field")}>
              <Icon name="search" />
            </RoundButton>
            <div
              id="search-field"
              className="search__field"
              onToggle={(e) => {
                // When the field opens as a popover, put the cursor in it.
                if (e.newState === "open") {
                  e.currentTarget.querySelector("input")?.focus();
                }
              }}
              {...popover}
            >
              {search}
            </div>
          </div>
          <div className="topbar__end">
            <a className="to-space tool" href="/" aria-label="See it in 3D"
              onClick={(e) => {
                // Take the star along: the 3D view opens on it.
                const star = /[#&]star=(\d{1,9})(?:&|$)/.exec(location.hash)?.[1];
                if (star !== undefined) e.currentTarget.href = `/#star-${star}`;
              }}><Icon name="ball" />3D</a>
            {tools}
            <nav className="links" aria-label="More about Star Search">
              <RoundButton className="links__open" label="More about Star Search" {...target("links-list")}>
                <Icon name="menu" />
              </RoundButton>
              <div id="links-list" className="links__list" {...popover}>
                <a href="/how-it-works">How it works</a>
                <a href="/about-the-data">About the data</a>
                <a className="links__third" href="/how-accurate">How accurate is it?</a>
              </div>
            </nav>
            {tag}
          </div>
        </header>
        <main id="map" className="stage__map">
          {children}
        </main>
        <div className="bottombar">
          <div className="bottombar__start">{bottomStart}</div>
          <div className="bottombar__end">{bottomEnd}</div>
        </div>
      </div>
      {panel}
    </div>
  );
}
