// Study tier: PLUMBING
//
// The picker: ties the picking grid to the running map. It asks the map where every star is
// drawn (`screenPosition`, the map's own projection, so picking and drawing cannot drift
// apart), sorts those places into the grid, and rebuilds only when something that moves the
// stars has changed: the zoom, the size of the map, a chart, a filter, or a new map. While the view is gliding
// to a new zoom it answers "none", because the stars are in motion and a click would land
// on the wrong one; as soon as the glide ends, the next question rebuilds the grid and is
// answered. Nothing runs between questions.
//
// Plain words, for the change summary: this file is the link between the map and the grid.
// It decides when the grid is out of date, and asks the grid; it keeps no list of stars of
// its own.
import type { MapControls, MapHandle } from "../../components/map/controls";
import { PickGrid } from "./grid";

export class Picker {
  private readonly grid = new PickGrid();
  private built: { handle: MapHandle; reach: number; width: number; height: number; rows: number; version: number } | null = null;

  constructor(
    private readonly controls: Pick<MapControls, "handle">,
    private readonly rows: number,
  ) {}

  /** True when the grid describes the map as it is now. Rebuilds it if it is stale; false while the view is moving or there is no map. */
  private fresh(): boolean {
    const handle = this.controls.handle;
    if (handle === null) return false;
    const { camera } = handle;
    if (camera.reachLy !== camera.targetReachLy) return false;
    const { width, height } = camera.viewport;
    const b = this.built;
    if (b !== null && b.handle === handle && b.reach === camera.reachLy && b.width === width && b.height === height && b.rows === this.rows && b.version === handle.version) return true;
    this.grid.rebuild(width, height, this.rows, (row, out) => handle.screenPosition(row, out));
    this.built = { handle, reach: camera.reachLy, width, height, rows: this.rows, version: handle.version };
    return true;
  }

  /** Forget the grid, so the next question rebuilds it (for example when a star has moved for some other reason). */
  invalidate(): void {
    this.built = null;
  }

  /** The row of the star under the point (x, y) in pixels from the map's top left, or -1. */
  at(x: number, y: number): number {
    return this.fresh() ? this.grid.nearest(x, y) : -1;
  }

  /** The keyboard's move from star `row` in the direction (dx, dy); -1 if there is nowhere to go. */
  move(row: number, dx: number, dy: number): number {
    if (!this.fresh()) return -1;
    const p = { x: 0, y: 0 };
    this.controls.handle?.screenPosition(row, p);
    return this.grid.inDirection(p.x, p.y, dx, dy, row);
  }

  /** Where the keyboard begins: the star nearest the middle of the map. */
  first(): number {
    if (!this.fresh()) return -1;
    const camera = this.controls.handle?.camera;
    return camera === undefined ? -1 : this.grid.nearestAnywhere(camera.viewport.width / 2, camera.viewport.height / 2);
  }
}
