// Study tier: PLUMBING
//
// The renderers of galaxies and black holes, together in a file that is fetched when the first one is
// near: most visits begin among the stars, and the page works before these are here.
import { Galaxies } from "../gl/galaxy";
import { Holes } from "../gl/hole";
import type { GL } from "../gl/kit";
import { Patient } from "../gl/patient";
import { Steady } from "../gl/steady";

export type Solid = { readonly galaxies: Galaxies; readonly holes: Holes; readonly slow: Steady; readonly slowHole: Patient };
export const makeSolid = (gl: GL, noise: WebGLTexture): Solid => ({ galaxies: new Galaxies(gl, noise), holes: new Holes(gl, noise), slow: new Steady(gl), slowHole: new Patient(gl) });
