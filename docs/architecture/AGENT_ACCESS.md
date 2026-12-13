# How an agent works with Star Search

A design, written 2026-12-13. No code exists for it yet. It answers Wasim's direction
that Star Search be "A.I native so that it allows agents really sophisticated and
cleverly thought through access to data, concepts, outcomes, results, loops".

## The idea in one paragraph

Star Search runs a Model Context Protocol (MCP) server. An agent (a person's own Claude,
or one of ours) gets a small set of **read-only tools** for stars, light curves and
concepts, and **one writing tool** that records a finding for a person to check. Every
result carries a **provenance record**: the exact upstream query, the data release, the
time it was fetched and the code version that shaped it. With that record a person, or
another agent, can re-run any step and get the same answer.

## The protocol this follows

Read on 2026-12-13: the current MCP specification is **revision 2026-07-28**
([changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog),
[tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools.md),
[overview](https://modelcontextprotocol.io/specification/2026-07-28/index.md); the
fetched copies were dated 2026-10-28). What the design relies on:

- **Stateless requests.** 2026-07-28 removed protocol sessions and the `initialize`
  handshake. "Servers that need cross-call state use explicit, server-minted handles
  passed as ordinary tool arguments." Our handles: `result_id` and `finding_id`.
- **Tool definitions** have `name`, `title`, `description`, `inputSchema`, an optional
  `outputSchema` and `annotations`. With an output schema, "Servers **MUST** provide
  structured results that conform to this schema", and a tool returning
  `structuredContent` "SHOULD also return the serialized JSON in a TextContent block".
  Schemas may use any JSON Schema 2020-12 keyword.
- **Resource links**: a tool "MAY return links to Resources"; we use them for full light
  curves and data manifests instead of stuffing large arrays into a result.
- **Two kinds of error**: protocol errors for malformed calls, and results with
  `isError: true` carrying "actionable feedback that language models can use to
  self-correct". Upstream outages (we saw several on 2026-12-13) are the second kind.
- **Security duties**: servers "MUST" validate all tool inputs, implement access
  controls, rate limit tool invocations and sanitise tool outputs; "there SHOULD always
  be a human in the loop with the ability to deny tool invocations"; clients must treat
  annotations as untrusted unless from a trusted server.
- **Long jobs**: tasks are now an official extension (`io.modelcontextprotocol/tasks`)
  with polling via `tasks/get`. Large Gaia queries use it.
- **Caching**: `tools/list` and `resources/read` results carry `ttlMs` and `cacheScope`.
- Not checked in this revision: the exact names of the tool annotation hints
  (`readOnlyHint` and others in earlier revisions). Confirm before building.

## The tools

Names follow the spec's guidance (ASCII letters, digits, `_`, `-`, `.`). Every tool
except `record_finding` only reads. Limits are proposals.

| Tool | Input | Returns | Limits |
| --- | --- | --- | --- |
| `find_star` | A name ("Algol"), a catalogue ID (`TIC 25155310`, `Gaia DR3 …`, `HIP …`), or a position with a radius | Up to 20 candidates: our `star_id`, every known identifier, position, magnitude, and how each was matched | Radius ≤ 1°; names resolved through SIMBAD (cached; mirror fallback) |
| `get_star` | `star_id` | The star card: position, distance with its uncertainty class, apparent and absolute brightness, colour and temperature, motion, radius, kind, variability, names; **each field with its source** | One star |
| `filter_stars` | The map's filters: distance range, brightness range, colour or temperature range, motion, radius range, variability class, sky region; a sort; a limit | Matching stars (the same fields as the map) and the total count | ≤ 5,000 rows per call (the Gaia DataLink limit, for consistency); paging by handle |
| `get_light_curve` | `tic_id`, `sector`, optional `max_points` | Time and flux arrays (downsampled to `max_points`, default 2,000, with the method stated), counts of points kept and dropped and why, and a `resource_link` to the full file | One star and sector per call; ≤ 20,000 points inline |
| `query_catalogue` | `service` (`gaia`, `tic`, `vsx`, `exoplanets`), an ADQL `SELECT` | Rows | Parsed, not string-built: a single `SELECT`, no writes, `TOP` ≤ 5,000 forced; 60-second timeout; Gaia jobs over that run as a task |
| `find_similar` | `star_id`, `k` | The k stars whose light changes most alike, with distances in fingerprint space | **Later**: needs Tools 2 and 3 (CORE) |
| `explain` | A term or concept | The glossary and study entry, with links | Text from our own docs only |
| `source_status` | none | The latest connectivity result per source, with its time | Cached; runs `python -m starsearch.data.connectivity` at most hourly |
| `record_finding` | A finding (below) | `finding_id`, status `unreviewed` | The only write. Needs a human's approval in the client; ≤ 20 per day per client |
| `get_finding` / `list_findings` | `finding_id`, or filters | Findings with their evidence and status | Read-only |

**Resources** (application-controlled context): `starsearch://glossary/{term}`,
`starsearch://sources/{name}` (the pages in `docs/data/sources/`),
`starsearch://datasets/{manifest}` (the map's data manifests),
`starsearch://lightcurves/{tic}/{sector}` (full files) and
`starsearch://findings/{id}`.

**Prompts** (user-controlled): "Investigate this star", "Compare these two stars",
"Check this finding". Each is a short recipe that names the tools to use and the
evidence to collect.

## Every result can be reproduced

Each tool result's `structuredContent` has a `provenance` object, defined once and
reused in every output schema:

```json
{
  "result_id": "res_7f3c…",
  "produced_at": "2026-12-13T23:08:04Z",
  "code": {"package": "starsearch", "version": "0.0.1", "git_commit": "…", "function": "starsearch.data.tess.load_light_curve"},
  "parameters": {"sector": 1, "tic_id": 25155310, "max_points": 2000},
  "sources": [
    {
      "name": "TESS SPOC 2-minute light curve",
      "release": "DATA_REL 42, spoc-5.0.10-20200904",
      "endpoint": "s3://stpubdata/tess/public/tid/s0001/0000/0000/2515/5310/tess2018206045859-s0001-0000000025155310-0120-s_lc.fits",
      "query": null,
      "retrieved_at": "2026-12-13T23:08:03Z",
      "rows": 20076,
      "licence": "Public domain; attribution required for refereed papers"
    }
  ],
  "processing": ["dropped 1,798 rows with QUALITY != 0", "dropped rows with non-finite TIME or PDCSAP_FLUX", "kept 18,278"],
  "cache": {"hit": false, "key": "lc:1:25155310:spoc-42"},
  "content_sha256": "…"
}
```

The rules:

1. The **exact** upstream request goes in `query` or `endpoint`: the ADQL text, the URL,
   or the S3 key. Not a paraphrase.
2. `release` names the data release the provider reports (Gaia DR4, TIC version
   20190415, SPOC `DATA_REL`), never "latest".
3. `git_commit` is the code that produced the result. A result from uncommitted code says
   so (`"dirty": true`).
4. `content_sha256` is the hash of the result's data in a canonical JSON form, so two
   runs can be compared without diffing by eye.
5. A cached result keeps its original `retrieved_at`; the agent sees how old it is.

## Limits and safety

- **Read-only by default.** No tool deletes or changes data. `record_finding` only
  appends.
- **Inputs parsed at the boundary.** Every argument is checked against its schema; IDs
  are integers in range (as `tess.py` already does: `_check_ids`); ADQL is parsed and
  rejected unless it is one `SELECT`.
- **Upstream fair use is enforced by the server, not left to the agent.** At most one
  request a second per provider, SIMBAD well under its "~5-10 queries per second" limit,
  Gaia's shared queue respected (back off on 503), ZTF's API used only for a handful of
  stars. A per-client budget (proposal: 500 upstream requests a day) caps a runaway loop.
- **Catalogue text is data, not instructions.** Star names, notes and comments from
  catalogues are returned in typed fields and never placed in a `description` or a
  prompt. This blocks prompt injection through data.
- **No secrets.** The first set needs no keys. If a keyed source is added later, its
  key stays on the server and never appears in a result.
- **Errors say what to do next**: "Gaia archive overloaded (HTTP 503). Retry after 60 s,
  use a smaller TOP, or use the cached result res_… from 2026-12-13."

## How an agent's finding is recorded so a person can check it

A finding is a claim plus everything needed to check it.

| Field | What it holds |
| --- | --- |
| `finding_id`, `created_at` | Server-assigned |
| `title` | One line |
| `claim` | One sentence a person can agree or disagree with, for example "TIC X's light curve repeats every 1.23 days, which VSX does not list" |
| `method` | The steps in order, each with the `result_id` it produced |
| `evidence` | The `result_id`s and resource links the claim rests on |
| `checks_done` | What the agent did to try to disprove it (another sector, a neighbouring star, a different detrending window) |
| `limitations` | What could make it wrong (blending, one sector only, sparse data) |
| `confidence` | `low`, `medium` or `high`, with one sentence of why |
| `author` | The agent and model, and the person whose session it ran in |
| `status` | `unreviewed`, then `confirmed`, `rejected` or `needs-more` |
| `reviewed_by`, `reviewed_at`, `review_note` | **Set only by a person**, never by an agent |

The status rule mirrors the learning map's: an agent can create and read findings but
cannot mark one reviewed. Findings are stored as one JSON file each, with a generated
Markdown page, so they can live in git and be read without the server. A reviewer
re-runs each step from its provenance and compares `content_sha256`.

## Loops

A typical research loop, which the tools are shaped for:

1. `filter_stars` for a group (for example, sure-distance stars within 300 light years
   with a TESS light curve and no VSX type).
2. `get_light_curve` for each, within the budget.
3. Later, `find_similar` to find their nearest neighbours by how their light changes.
4. `record_finding` for anything that stands up, with its checks.
5. A person reviews; confirmed findings can appear on the map as a layer, with their
   evidence one click away.

## Study tiers when built

The MCP server, transport and caching: PLUMBING. The provenance record and the finding
schema: SUPPORTING (they decide what "reproducible" means). Anything that computes a
fingerprint or similarity: CORE, under the review queue limit.

## Open questions

- Who may call the server: only local clients (stdio) at first, or a hosted endpoint
  with sign-in? A hosted endpoint needs authorisation as the spec describes.
- Where findings live: the repository (simple, reviewable in pull requests) or a small
  database behind the site.
