// Study tier: PLUMBING
//
// Panel: a solid surface with a hairline edge, at the right on wide screens and a bottom
// sheet on narrow ones. Sheet: always a bottom sheet (for example the list of
// arrangements on a phone). Both hide with the `hidden` attribute when closed. Dragging
// and focus handling are added by the packages that use them.
import type { ComponentChildren } from "preact";
import { RoundButton } from "./Buttons";
import { Icon } from "./Icon";

type SurfaceProps = {
  open: boolean;
  title: string;
  onClose?: () => void;
  children?: ComponentChildren;
};

export function Panel({ open, title, onClose, children }: SurfaceProps) {
  return (
    <aside class="panel" aria-label={title} hidden={!open}>
      <span class="panel__grip" aria-hidden="true" />
      <div class="panel__head">
        <h2 class="panel__title">{title}</h2>
        {onClose ? (
          <RoundButton label="Close" onClick={onClose}>
            <Icon name="close" />
          </RoundButton>
        ) : null}
      </div>
      <div class="panel__body">{children}</div>
    </aside>
  );
}

export function Sheet({ open, title, onClose, children }: SurfaceProps) {
  return (
    <section class="sheet" role="dialog" aria-label={title} hidden={!open}>
      <span class="sheet__grip" aria-hidden="true" />
      <div class="sheet__head">
        <h2 class="sheet__title">{title}</h2>
        {onClose ? (
          <RoundButton label="Close" onClick={onClose}>
            <Icon name="close" />
          </RoundButton>
        ) : null}
      </div>
      <div class="sheet__body">{children}</div>
    </section>
  );
}
