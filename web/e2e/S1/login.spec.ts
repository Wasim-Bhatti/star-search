// Study tier: PLUMBING
//
// The site behind a login, as on a protected Vercel address or in Claude's preview: every file, not
// only the page, is refused to anybody who does not send the login cookie. Until 2026-12-24 the
// page asked for its data and pictures without the cookie, so there the Earth had no photograph.
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { expect, test } from "@playwright/test";

let gate: Server;
const refused: string[] = [];

test.beforeAll(async ({}, info) => {
  const site = info.project.use.baseURL!;
  gate = createServer(async (req, res) => {
    if (!/(^|; )login=yes(;|$)/.test(req.headers.cookie ?? "")) {
      refused.push(req.url!);
      return void res.writeHead(401).end("log in first");
    }
    const answer = await fetch(site + req.url!);
    const type = answer.headers.get("content-type");
    res.writeHead(answer.status, type === null ? {} : { "Content-Type": type }).end(Buffer.from(await answer.arrayBuffer()));
  });
  await new Promise<void>((done) => gate.listen(0, "127.0.0.1", done));
});
test.afterAll(() => new Promise((done) => gate.close(done)));

for (const [address, there] of [["/#body-Earth", ".space__where"], ["/map", ".map canvas"], ["/about-the-data", "main"]] as const)
  test(`${address} gets all of its files when it stands behind a login`, async ({ page, context }) => {
    test.setTimeout(90_000); // the 3D page fetches some 240 files since the stars come in pieces, and leaves time for pictures in between
    const home = `http://127.0.0.1:${(gate.address() as AddressInfo).port}`;
    await context.addCookies([{ name: "login", value: "yes", url: home, httpOnly: true, sameSite: "Lax" }]);
    refused.length = 0;
    await page.goto(home + address);
    await expect(page.locator(there).first()).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(refused).toEqual([]);
  });
