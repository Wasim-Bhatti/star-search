// Study tier: PLUMBING
import { expect, it } from "vitest";
import { somebodyStays } from "./stay";

const nobody = new EventTarget() as unknown as Window;
const done = async (p: Promise<void>, ms: number): Promise<boolean> => Promise.race([p.then(() => true), new Promise<boolean>((r) => setTimeout(() => r(false), ms))]);

it("somebody stays who touches the page, or who has looked for long enough", async () => {
  const page = new EventTarget();
  const stays = somebodyStays(1e4, page as unknown as Window);
  expect(await done(stays, 20)).toBe(false);
  page.dispatchEvent(new Event("pointerdown"));
  expect(await done(stays, 20)).toBe(true);
  expect(await done(somebodyStays(10, nobody), 200)).toBe(true);
});
