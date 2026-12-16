// Study tier: PLUMBING
//
// The arrangements the first release has, in the order the bar shows them. Around us is home;
// the other two are charts. Size, Motion and In our sky are not here on purpose: the data cannot
// keep their promise yet, and a control that is switched off still has to be explained
// (`docs/design/map-concept.md`, "The first release").

export type ArrangementId = "around" | "colour" | "light";
export type ChartId = Exclude<ArrangementId, "around">;

export type Arrangement = {
  readonly id: ArrangementId;
  /** The name on the button. */
  readonly name: string;
  /** One line for the sheet: what decides where a star goes. */
  readonly line: string;
};

export const ARRANGEMENTS: readonly Arrangement[] = [
  { id: "around", name: "Around us", line: "Every star at its real distance from us." },
  { id: "colour", name: "Colour and brightness", line: "Hot stars on the left, cool ones on the right. The brightest stars are at the top." },
  { id: "light", name: "How light changes", line: "How long each star takes to brighten and fade again, and by how much." },
];

export const isChart = (id: ArrangementId): id is ChartId => id !== "around";
export const nameOf = (id: ArrangementId): string => ARRANGEMENTS.find((a) => a.id === id)?.name ?? "";
