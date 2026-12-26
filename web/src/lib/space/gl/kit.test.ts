// Study tier: PLUMBING
//
// A program that comes into a running picture is not used before the driver has built it.
import { describe, expect, it } from "vitest";
import { built, Program, type GL } from "./kit";

/** A driver that needs `turns` more questions until it has built what it was asked for. */
function driver(turns: number, canBeAsked: boolean) {
  const asked: string[] = [];
  const gl = {
    VERTEX_SHADER: 1, FRAGMENT_SHADER: 2, LINK_STATUS: 3, ACTIVE_UNIFORMS: 4,
    createProgram: () => ({}), createShader: () => ({}), shaderSource() {}, compileShader() {}, attachShader() {}, linkProgram() {}, deleteShader() {},
    getExtension: () => (canBeAsked ? { COMPLETION_STATUS_KHR: 5 } : null),
    getProgramParameter: (_: unknown, what: number) => {
      asked.push(what === 5 ? "done?" : "wait");
      return what === 5 ? turns-- <= 0 : what === 4 ? 0 : true;
    },
  } as unknown as GL;
  return { gl, asked };
}

describe("a new program", () => {
  it("is waited for by asking, never by a question that makes the page stand still", async () => {
    const { gl, asked } = driver(3, true);
    const program = new Program(gl, "", "");
    await built(gl);
    expect(asked).toEqual(["done?", "done?", "done?", "done?"]);
    expect(program.handle).toBeDefined();
    await built(gl);
    expect(asked.filter((a) => a === "done?")).toHaveLength(4); // one in use is not asked about again
  });
  it("is not waited for when the driver cannot be asked, or belongs to another picture", async () => {
    const [deaf, slow, quick] = [driver(3, false), driver(1e9, true), driver(0, true)];
    for (const { gl } of [deaf, slow, quick]) new Program(gl, "", "");
    await built(deaf.gl);
    await built(quick.gl);
    expect(deaf.asked).toEqual([]);
    expect(slow.asked).toEqual([]);
  });
});
