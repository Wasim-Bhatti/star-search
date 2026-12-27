// Study tier: PLUMBING
//
// The canvas of the WebGPU worlds is on the page only while a world is on it. Node has no graphics card, so the renderer and
// the world are stand-ins; how a world looks cannot be tested here.
import { expect, it } from "vitest";
import { Worlds3, type Frame, type WorldShot } from "./worlds";

it("lays its canvas over the picture only while there is a world on it", () => {
  const style = { visibility: "" };
  const nothing = (): void => undefined;
  const renderer = { domElement: { style }, clear: nothing, clearDepth: nothing, render: nothing };
  const all = Reflect.construct(Worlds3, [renderer, nothing]) as Worlds3;
  (Reflect.get(all, "worlds") as Map<string, unknown>).set("Mars", { scene: null, prepare: nothing });
  const frame: Frame = { focal: [1, 1], shift: [0, 0], pixelAngle: 1e-3 };
  const seen = [style.visibility];
  for (const shots of [[], [{ looks: { name: "Mars" } } as WorldShot], []]) {
    all.draw(shots, frame);
    seen.push(style.visibility);
  }
  expect(seen).toEqual(["hidden", "hidden", "", "hidden"]);
});
