---

**2026-12-26 — analytics expansion: Vercel Speed Insights added, first custom Web Analytics events on core user actions**

### Added

- **Vercel Speed Insights** (`@vercel/speed-insights` ^2.1.1) mounted alongside Web Analytics in `app/src/app/layout.tsx` (`<SpeedInsights />` from `@vercel/speed-insights/next`). Real-visitor Core Web Vitals (LCP/INP/CLS/TTFB) now land in the Vercel dashboard's Speed Insights tab — the LCP regressions the perf worktree kept having to hunt with synthetic probes get a continuous field-data signal instead. Zero-cost on the Hobby plan; no budget impact (§zero budget).
- **First custom Web Analytics events** via a new `app/src/lib/analytics.ts` (`trackEvent()` wrapper around `track` from `@vercel/analytics`, production-gated identically to `<Analytics />`, attributes restricted to string/number/boolean): `mission_action` (`action: claim|unclaim|dismiss|undismiss`, fired from `MissionActions.callAction` on confirmed success), `repo_submitted` (`notify_opt_in`, fired from `SubmitRepoForm` on a 2xx), and `notification_subscription` (`action: subscribe|unsubscribe`, fired from `NotificationToggle` on confirmed success). Events carry aggregate signals only — no user identifiers, repo names, or free-form values, per transparency-first. `app/src/lib/analytics.test.ts` covers the production gate and forwarding.
- Existing Vercel Web Analytics (`@vercel/analytics` ^2.0.1, `<Analytics />`) is unchanged; this entry's work is the first-party Vercel integration set beyond page views.

---

**2026-12-26 — repo cleanup sweep: one-shot agent scaffolding removed, raw perf probe dumps pruned (100 files, ~41 MB), agent-local dirs gitignored**

### Changed

- **`.opencode-tasks/` removed.** The five staged `TASK-*.md` files and `run-all.sh` were the 2026-09-25 audit-pass delegation scaffolding; HANDOFF.md itself records that all five tasks executed and landed in `f2cbd93` (2026-09-26, PR #17). The paper trail stays in git history and the 2026-09-26 CHANGELOG entry; one-shot agent run-books no longer sit at HEAD.
- **`reports/perf` raw probe dumps pruned (100 files, ~41 MB — 78% of the tracked tree by bytes).** The 2026-08-30 and 2026-09-05 rounds' cold/warm-N Lighthouse JSON series, `curl-probes.txt`, and `metrics.txt` are machine output; the distilled analysis remains in the round `summary.md` files, the round READMEs, and the ADR 0055/0056 proposal drafts. Every raw file a summary references as evidence is retained verbatim (round-1 cold baselines + screenshots, round-2 referenced passes, round-3 chip/curl probes); recent bundles (2026-09-25 cold start, 2026-11-02, 2026-11-16 LCP audit, `sarif-round-trip`, ADR verification probes) are untouched. Full dumps remain reachable in history via `git log --diff-filter=D -- reports/perf`.
- **`.hermes/` and `.impeccable/` added to `.gitignore`** (any depth, covering `app/.impeccable/` too): agent/skill-local state and caches, same policy as `.agent-locks/` and AGENTS.md — machine artifacts, never repo content.

---

**2026-11-18 — hotfix: badge endpoint moved to `/api/badge/[owner]/[name]`; the first cut 500'd every `/api/repos` route in production (#38)**

### Fixed

- **The repo badge endpoint, as shipped in the 2026-11-17 sweep, broke the entire `/api/repos` route subtree in production.** The first cut served it at `/api/repos/[owner]/[name]/badge.svg`, but Next.js requires identical slug names at every dynamic segment position, and the pre-existing `/api/repos/[id]/{bookmark,unbookmark,withdraw,notifications/*}` tree already claims position one for `id`. Next throws `You cannot use different slug names for the same dynamic path ('id' !== 'owner')` at server start — and every route under `/api/repos/*` (including bookmarking and notification subscribe, which worked the day before) returned 500 from the 2026-11-17 deploy until this fix. Caught by live verification, not by CI: the colocated route tests invoke the handler directly and never see Next's route table, and the production build passes (route-table assembly happens at runtime).
- **Badge endpoint relocated to `GET /api/badge/[owner]/[name]`** (same handler, same SVG, same cache headers); the repo page's copy-paste snippet updated, and its fallback domain corrected from the unregistered `deptend.dev` to `deptend.vercel.app` (ADR 0015). The issue's proposed URL shape is therefore not implementable — recorded here and on #38.
- **New `app/src/app/api/route-tree.test.ts`** walks the real `app/src/app/api` tree and fails on any slug-name conflict at a shared position — the class-level guard for this failure mode (sabotage-verified: a planted `[owner]` probe fails the test, the fixed tree passes).
- `health-check.yml` now probes `/api/badge/SpIob/deptend-go-test-fixture` (six-hourly), so an endpoint-class outage of this shape surfaces within one health-check cycle instead of silently persisting.

---

**2026-11-18 — issue-sweep closure: fix-PR link on claimed missions (#42), local-scan hint on the submit form (#45), SARIF code-scanning round-trip (#34)**

### Added

- **Fix-PR link on claimed missions (#42, ADR 0068):** the mission's current claimant can attach the fix's pull-request URL from the claimed card (inline editor in `MissionActions`; empty input clears it), and every card — including other users' claims — renders a "fix PR ↗" link when one is set. Backend: migration `0010_mission_pr_link` adds nullable `missions.pr_url` + `pr_url_added_by` (Option 1 of the issue's three options, decided by Mico 2026-11-18); `setMissionPrUrl()` in core is a guarded single-statement UPDATE whose WHERE carries `status='claimed' AND claimed_by=$login` — the same claimant-ownership rule as unclaim; new `POST /api/missions/[id]/pr-link` runs the full ADR 0037 gate stack with a colocated route suite (both origin paths, real `parsePullRequestUrl`, real rate limiter) and revalidates only the `missions` tag (the directory counts don't read the link). URLs are validated by a new strict `packages/core/src/pipeline/parse-pr-url.ts` (sibling of ADR 0066's repo-URL parser) and stored normalized. Migration applied to both Neon branches same day; ADR 0068 stays Proposed until a live signed-in write is observed (flagged, not silently flipped).
- **Local-scan hint on the submit form (#45's cheap interim):** while the URL field holds a GitHub repo URL, the form shows the exact `npx @deptend/cli <local-path> --github-url <url>` command for an instant scan on the visitor's own machine — zero server cost, per the issue's ship-now recommendation. Display-only (never blocks submission); the server-side scan-preview remains deferred until real demand, per the same decision.

### Fixed

- **CLI SARIF output now validates against GitHub code scanning** (#34 acceptance round-trip): the first real upload to a scratch public repo's code scanning failed with `instance.runs[0].columnKind is not one of enum values: utf16CodeUnits,unicodeCodePoints` — the formatter emitted `"utf16"`, and the unit test asserted that exact wrong value. `columnKind` is now the valid `"utf16CodeUnits"`, and the test asserts the closed SARIF 2.1.0 enum. Caught by the live round-trip, not by mocks — the §6 meta-lesson again; evidence in `reports/sarif-round-trip/2026-11-18/`.

---

**2026-11-17 — usability sweep: 12 features across the CLI, dashboard, and notifications (#32–#44)**

### Added

- **CLI (issues #32–#35):** `--github-url` is now optional for git clones — the URL auto-detects from `origin`/`upstream` remotes (SSH-form remotes parse too; `parseGithubUrl` gained an SSH pattern and normalizes both forms, so the submission route's stored URLs are unchanged). `--fail-on <severity>` / `--fail-on-count <n>` gate CI runs (exit 0/1/2 contract, stderr summary of offending missions); `--format sarif` (SARIF 2.1.0, scoring inputs in `result.properties`) and `--format markdown` join human/JSON output; `--baseline <file>` diffs new/resolved/unchanged with `--fail-on-new`. README flag table + CI recipes updated.
- **Mission permalinks (#37):** new `/mission/[id]` server-rendered page — full advisory block, action hint, score inputs, and confidence flags at a shareable URL; card titles link to it. New `getMissionById()` core query (ADR 0012); the shared `AdvisorySummary` projection gained `cvssScore`/`epssScore` (SELECT-list order is load-bearing — test fixtures updated, live-validated against dev Neon).
- **Repo-owner claim mark (#41):** mission cards show a "repo owner" tag when `claimed_by` equals the repo owner; org-owned repos get no mark (an org can't be a session).
- **Repo badge (#38):** `GET /api/repos/[owner]/[name]/badge.svg` — self-hosted shields-style SVG ("12 missions · 3 high" / "clean"), edge-cached (s-maxage=300), XML-escaped, 404 for unknown repos; copy-paste snippet on the repo page. Reuses `getRepoBoardPage` — no new core queries.
- **Freshness + skip/error transparency (#40):** repo pages show "last scanned X ago" and a plain-language status (with `ingestionError`) for pending/skipped/failed repos; directory rows show a muted skipped/failed chip so the "N skipped" count is inspectable.
- **Copy-as-Markdown (#39):** board button copies the current page's missions as a markdown table (repo column on the global board only), with clipboard fallback and an `aria-live` "Copied" confirmation; pure formatter module + tests.
- **Notification event-type picker (#43):** the binary Notify toggle is now a disclosure with four checkboxes (default all four, so existing behavior is preserved); stored per-repo prefs are surfaced through a new `getSubscribedRepoEventTypes()` core read wired into the directory queries. Focus trap, Escape/click-outside handling.
- **Submitter opt-in (#44):** the submit form offers "Notify me about new missions on this repo", **default off** (opt-in-only); it subscribes with `["new_mission"]` only after a successful submission and never turns a failed subscribe into a failed submit.
- **pnpm-lock.yaml parsing (#36):** hand-rolled, dependency-free parser for `lockfileVersion` 6.x/9.x (root importer; unknown versions set the unparseable flag instead of guessing); registered in the ADR 0038 lock-parser registry, closing the last npm-ecosystem lockfile gap — pnpm repos now get `resolved_version` and stop carrying `no_lock_file`. See the dated update section in `docs/adr/0038-lock-file-parsing.md`.

### Fixed

- **CLI gate hygiene:** the new CLI modules shipped with lint/type violations the agent's narrower checks missed (exactOptionalPropertyTypes on the `diff` option, unused vars, `Array<T>` style, unformatted files) — all corrected; the full §6 gate passes from a clean state.

---

**2026-11-16 — /missions LCP "regression" investigated: single-run audit noise; weekly audit now measures median-of-3**

### Investigated

- **Kanban task "Fix LCP regression on /missions page" closed as a measurement defect, not an app one.** The weekly Lighthouse series for `/missions` (317 → 463 → 465 ms across 11-01 → 11-15) is single-run iad-runner ↔ sin1-function flight variance, not a code regression: the series was never monotonic (10-04 measured 522 ms — worse than the "regressed" weeks), every client-side metric improved over the same window (TBT 121 → 0 ms, bootup 251 → 55 ms), the document payload _shrank_ while stream end _grew_, and `git diff 325eb3d..HEAD` touches `/missions`' render path only with the dev-only `logRequestTimings()` wiring. Live browser measurement against prod (element-attributed LCP, Singapore vantage): the LCP element is the static header `<p>` of the 2026-09-05 round-3 Suspense refactor, painting from the first HTML flush at byte ~3.3 KB of the stream — FCP == LCP in every pass, warm LCP 256-344 ms. Full evidence in `reports/perf/2026-11-16-missions-lcp-audit/`.
- **The only real >1 s LCP path is the documented Hobby cold start** (measured live: cold-function pass FCP/LCP 1,268 ms vs 256-344 ms warm; curl first-hit TTFB 2.10 s vs 0.23 s warm). Keeping the function warm for real users would need an external DB-free ~5-min pinger — surfaced as a decision point, not built (GitHub Actions cron is too unreliable at 5-min granularity; keep-alive must not touch Neon, whose 190 free compute-hours/month cannot cover 24/7).

### Changed

- **`.github/workflows/perf.yml`**: the weekly audit now runs **3 cold passes per page** (fresh `--user-data-dir` each) and asserts on the per-page **median** LCP and performance score; thresholds unchanged (2500 ms / 80). The assert step derives the expected page slugs from `PAGES` itself and fails loudly on missing/extra/misnamed reports (inverse guard), replacing the file-listing-trust logic. PAGES/PASSES moved to job-level env so both steps share one source of truth. Verified locally against the real 11-15 artifacts (green unmodified; a single 3000 ms spike absorbed by the median; two spiked passes trip the threshold; phantom/stale report shapes fail) and live: the first dispatch (43818767055) caught a real defect the local harness had masked — `$INPUT_PAGES` is unbound in the assert step under `set -u` without a step-level `env:` definition — fixed by mirroring the Lighthouse step's `INPUT_PAGES: ${{ inputs.pages }}`; its 12 uploaded cold passes were then assert-verified locally (missions median 439.7 ms), and the re-dispatch (43820211756) is fully green with live medians root 1012.6 ms/98, missions 546.3 ms/100, org 585.7 ms/100, repo 943.6 ms/99.

---

**2026-11-16 — `@deptend/cli` published to npm; the entry gate that silently no-oped (ADR 0067)**

### Fixed

- **`@deptend/cli@0.1.1` — the packaged CLI exited 0 having printed nothing.** The module-entry gate compared `process.argv[1]` (the `node_modules/.bin/deptend` symlink) against `import.meta.url` (the real file behind it) unresolved, so `main()` never ran under the package's normal invocation. `npx @deptend/cli --help` produced 0 bytes with exit 0 while every source-level check stayed green. Fixed by realpath-resolving both sides (ADR 0067).

### Added

- **`docs/adr/0067-cli-entry-gate-bin-symlink.md`** (new): the defect as reproduced against the published package, why ADR 0065's tarball verification passed anyway (it exercised the artifact's real path, never the bin shim), and the symlink-resolving gate.
- **`cli/src/index.test.ts`**: `isEntryPoint` regression block (5 cases) built on a real temp-dir symlink. The symlink case fails against the 0.1.0 implementation and passes against the fix — verified both ways, not assumed.

### Changed

- **`cli/src/index.ts`**: the inline `isMainModule` const is now the exported, unit-testable `isEntryPoint(entryPath, moduleUrl)` — `realpathSync` on both sides, and an unresolvable path returns `false` rather than throwing at module load.
- **`cli/package.json`**: `0.1.0` → `0.1.1` (fix) → `0.1.2` (gate extraction + regression test), so the published artifact and `main` do not diverge.

### Published

- `@deptend/cli` 0.1.0 and 0.1.1 to the public npm registry under the `@deptend` organization scope; `latest` = 0.1.1 at time of writing, with 0.1.2 packed and awaiting a maintainer 2FA publish.
- Live verification, all from the **published** package, not `src/`: `npx @deptend/cli@0.1.0 --help` → exit 0 with 0 bytes; `@0.1.1 --help` → 512 bytes of usage; a full analysis run through `npx` against live OSV/npm/GitHub → 7 ranked missions written, exit 0, with live GitHub repo metadata in the output.

---

**2026-11-16 — Dependabot major-bump ignores + fast-check v4 migration**

### Changed

- **`.github/dependabot.yml`**: added `ignore` entries for four semver-major npm bumps per project policy (ADR 0058): `postgres` 3→4 (devDep, ESM/Date semantics), `eslint-config-next` 15→16 (Next 16 target), `@types/node` 22→26 (precedent: #9 closed 2026-10-30), `@renovatebot/pep440` 5→6 (runtime dep, Node ≥24.10 floor). Dependabot will close PRs #21–#24 on next evaluation.
- **`docs/adr/0058-ci-cd-pipeline-hardening.md`**: new dated update section documenting the ignore decisions and rationale.

### Fixed

- **`cli/src/property.test.ts`**: fast-check 4 (3.23.2 → 4.10.2) now emits `Invalid Date` by default (upstream PR #5589), which broke the published_at tie-break property test (comparator returned NaN). All 9 `fc.date({min, max})` arbitraries updated with `noInvalidDate: true` per migration guide. Verified: cli suite 113 passed, property test green on 5 consecutive random seeds; all gates (typecheck, lint, format:check) pass.

### Merged

- **PR #25** (fast-check 4.10.2): merged after fix, commit `a18bf8a`.
- **PR #26** (dawidd6/action-send-mail 23→24): merged, commit `90db200`.

---

**2026-11-16 — Fix the two follow-ups from ADR 0065 (ADR 0066)**

### Fixed

- **Parser decoupling (ADR 0065 follow-up #1):** `parseGithubUrl` moved from `db/repos.ts` to `pipeline/parse-github-url.ts`, removing `drizzle-orm` from the CLI's module graph. Bundle size reduced from 636.5 KB to 530.3 KB (106 KB, 16.7%).
- **Token warning (ADR 0065 follow-up #2):** CLI now reads `GITHUB_TOKEN ?? GH_INGEST_TOKEN`, warns naming `GITHUB_TOKEN` as primary and `GH_INGEST_TOKEN` as CI fallback. The dead `github-token-warning.ts` module removed from `core` (it had exactly one consumer, the CLI, and its message was wrong for that consumer).

### Changed

- `packages/core/src/db/repos.ts`: removed `GITHUB_URL_PATTERN` and `parseGithubUrl`; added pointer comment (ADR 0066).
- `packages/core/src/db/repos.test.ts`: moved `parseGithubUrl` test block to new `pipeline/parse-github-url.test.ts`; updated header and import.
- `packages/core/src/pipeline/parse-github-url.ts`: new file with implementation and header explaining the data-layer boundary (ADR 0066).
- `packages/core/src/pipeline/parse-github-url.test.ts`: new file with moved tests.
- `app/src/app/api/repos/route.ts`: split import — `parseGithubUrl` from pipeline path, others from db path.
- `cli/src/index.ts`: reads `GITHUB_TOKEN ?? GH_INGEST_TOKEN`; inline warning names both variables; doc updated.
- `packages/core/package.json`: removed `./pipeline/github-token-warning.js` export.
- `packages/core/src/pipeline/github-token-warning.ts`: deleted (dead code — single consumer, wrong message).

### Added

- **`docs/adr/0066-decouple-parser-from-data-layer.md`** (new): decision record with bundle size evidence, the dead-code finding, and rollback plan.

---

**2026-11-15 — CLI packaged for npm: bundled, zero-dependency artifact (ADR 0065)**

### Added

- **`docs/adr/0065-cli-bundled-for-npm-distribution.md`** (new): full decision record — the reproduced install-404, the four alternatives with their measured failure modes (`bundledDependencies` rejected by pnpm's isolated node-linker; forced via npm it ships `core` but not core's transitive deps, so the CLI still dies on `drizzle-orm`; publishing `@deptend/core` publicly; a bespoke specifier-rewrite), and the three load-bearing build details.
- **Packaging metadata on `cli/package.json`** ahead of first publish: `files: ["dist"]`, `publishConfig.access: public`, `repository` (with `directory: "cli"`), `homepage`, 11 registry `keywords`, and a `prepublishOnly` build hook.

### Changed

- **`cli/package.json` — the CLI is bundled for distribution, per [ADR 0065](docs/adr/0065-cli-bundled-for-npm-distribution.md).** The build moves from `tsc` emit to a single esbuild invocation (`rm -rf dist && esbuild src/index.ts --bundle --platform=node --format=esm --target=node20 --outfile=dist/index.js`), which inlines `@deptend/core` and its dependencies into one 621.6 kB `dist/index.js`. `@deptend/core` moves from `dependencies` to `devDependencies` — it is now a build-time input, not something a consumer resolves. **The published manifest declares no runtime dependencies at all**, so installing the CLI resolves nothing from the registry. `esbuild` (^0.28.2) is a new CLI `devDependency`; it was already present transitively, so no change to `pnpm-workspace.yaml` or the pnpm overrides block. A `createRequire` banner is required because `@yarnpkg/lockfile` is CommonJS and calls `require("path")` dynamically — without it the ESM bundle dies on `Error: Dynamic require of "path" is not supported`. Type checking is unchanged (the separate `tsc --noEmit` gate remains), and the CLI's test suites still run against `src/`.
- **`cli/package.json` `bin.deptend` now points at the bundle**, and `dist/` is removed before every build. The previous `tsc` build left 60 files in `dist/`; with `files: ["dist"]` the publish would have carried 59 stale modules plus a sourcemap describing code no longer in the package.

### Fixed

- **Publishing `@deptend/cli` would have shipped a broken package to every user, silently.** `pnpm pack` rewrote its `workspace:*` dependency to `@deptend/core@0.0.1` — private and never published — so `npm install` of the produced tarball failed with `404 '@deptend/core@0.0.1' could not be found` and every `npx @deptend/cli` invocation would have died at install. Reproduced end to end before the fix, and re-verified after: the tarball now installs as `added 1 package … in 761ms` with zero registry dependency resolution, `--help` renders, and a full analysis against a real npm fixture with a live `--github-url` produced 12 ranked missions with scores, effort labels, and confidence flags, exit 0. Only Node builtins remain as bare imports in the bundle. _(No user was ever exposed — this was caught before first publish.)_
- **README documented `npx deptend`, which cannot resolve.** The package is `@deptend/cli`, so `npx deptend` looks for a package by that name and finds nothing. Corrected to `npx @deptend/cli` throughout, and the "not yet published to the npm registry" note replaced with the real invocation.

### Fixed (see ADR 0066)

- `core/src/pipeline/parse-github-url.ts` imports `core/src/db/repos.ts`, dragging `drizzle-orm` into a local-first, no-DB CLI's runtime graph purely to reach a URL-string parser. Extracting the pure parser would drop the ORM from the bundle entirely. Deferred: it touches `core`, which the dashboard also consumes.
- `cli/src/index.ts:131` reads `GITHUB_TOKEN`, but the shared `GITHUB_TOKEN_WARNING` constant it prints tells users to set `GH_INGEST_TOKEN`. A CLI user following the warning sets a variable the CLI never reads.

---

**2026-11-15 — Upstash rate-limit DB liveness + analytics hygiene (ADR 0064)**

### Added

- **Upstash DB keepalive + health check** (`scripts/upstash-health.mjs`, `.github/workflows/health-check.yml`): every 6 hours the workflow runs a PING + SET + GET round-trip against the rate-limit database. Prevents free-tier archival after ≥30 idle days (Upstash policy) and fails loudly (email alert) if the DB is unreachable, archived, or credentials are invalid — catching the silent fail-open security regression that an archived DB causes (ADR 0056). Activity: ~360 commands/month (well within 500K free tier). Script runnable locally with `node --env-file=.env.local scripts/upstash-health.mjs`.
- **Upstash health unit tests** (`scripts/upstash-health.test.js`): 9 cases exhaustively covering the `HealthResult` union (ok, 401, 500/404, network error, SET failure, GET mismatch, timeout, missing creds) plus a secret-leak guard asserting the token never appears in any error output.
- **Rate-limiter analytics hygiene test** (`app/src/lib/rate-limit-redis.test.ts`): two new cases asserting the Ratelimit constructor receives `analytics: false` and the correct prefix (`ratelimit:repo-submission`, `ratelimit:mission-action`).

### Changed

- **`app/src/lib/rate-limit-redis.ts`**: `analytics: true` → `analytics: false`. Empirical justification: the events ZSET had `TTL = -1` (never expires), retained per-login identifiers forever with no consumer in the repo, and cost an extra Redis command per check. With `analytics: false` only the transient window key (60s TTL) is written. The orphaned analytics key from the 2026-10-30 verification was deleted live (DBSIZE 1 → 0).
- **`app/vitest.setup.ts` (new) + `app/vitest.config.ts`**: the app test suites are now hermetic — the setup file deletes `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` from `process.env` before any test module loads, so the suites always exercise the in-memory limiter (the documented CI contract). Found during this audit: vitest inherits the ambient shell environment, so on a machine with the credentials exported (a sourced `.env.local`, direnv, `--env-file`) the route suites and `rate-limit.test.ts` silently wrote real keys to the **production** rate-limit database — 20 `ratelimit:repo-submission:user-*` keys (1 h TTL) appeared in the live DB after one local `vitest run`, consuming shared free-tier commands and leaving cross-run state that can flake the per-login budget assertions. Those keys were deleted. Tests that need the Redis path set the variables themselves per test (`rate-limit-redis.test.ts`), so this changes nothing for them.

### Documentation

- **`docs/adr/0064-upstash-liveness-and-rate-limiter-hygiene.md`** (new): full decision record with empirical evidence table, live-verification summary, and rollback plan.
- **`reports/upstash-db-audit/2026-11-15/`** (new): probe outputs, DBSIZE snapshots, analytics key contents, health script happy/sad path runs.

---

**2026-11-02 — Cargo (crates.io) ecosystem implemented (ADR 0063)**

### Added

- **Rust/Cargo as the fourth ecosystem, per [ADR 0063](docs/adr/0063-cargo-ecosystem.md):** detection order is now npm → PyPI → Go → cargo across `scripts/ingest.js`, `cli/src/pipeline/detect-step.ts`, and the submission pre-check. New modules in `packages/core/src/ingestor/`: `cargo-parse.ts` (root `Cargo.toml` — the three standard dependency tables, inline-table + workspace-inherited + git/path shapes, `[target]`/`[patch]` inert), `cargo-lock-parse.ts` (`Cargo.lock` via smol-toml, all names into `transitivePackages` for `mergeManifestWithLock` to diff against the manifest — the go.sum division of labor), `cargo.ts`/`local-cargo.ts` (factory-based HTTP + filesystem ingestors), `cargo-registry.ts` (`CratesRegistryFetcher` over `crates.io/api/v1/crates/<name>`, User-Agent required, **concurrency 1** per crates.io's ~1 req/s policy — the ADR's flagged decision point; a hard pacer is the follow-up if a real repo trips a 429). OSV gains `cargo → "crates.io"` + SEMVER-only ranges (live-confirmed on RUSTSEC-2020-0071). `Cargo.lock` added to the shared parser registry; `Cargo` label/color added to the UI (filter options, badge, Tailwind palette `#8E4585`).
- **Migration `0009_ambitious_wendell_vaughn`** (`ALTER TYPE ecosystem ADD VALUE 'cargo'`, plus a byte-identical drop/recreate of `idx_mission_scores_composite_tier` — snapshot-normalization no-op, see the ADR's as-built note 2). **Applied to both Neon branches 2026-11-02** (dev `br-cool-grass`, then production `br-square-hill`) with ledger rows inserted under the exact file hash; post-migration `enum_range` = `{npm, pypi, go, cargo}` and identical tier-index definitions verified on both; the dev↔production schema diff is empty apart from production's pre-existing `pg_stat_statements`. Pre-migration restore point on dev: branch `dev-restore-point-pre-0009` (`br-spring-leaf-aomwmc2f`).

### Changed

- **Two pre-existing non-compile-enforced ecosystem dispatches converted to exhaustive `Record<Ecosystem, …>` maps** (the ADR 0024 trap class): `scorer/mission-type-detector.ts`'s `isVersionBehind()` if/else and `scorer/bump-inference.ts`'s `inferBumpForEcosystem()` if/else. `cargo` would silently have run PEP-440 logic on semver strings before this.
- `registry-base.ts` gained a `buildRequestHeaders()` hook (default undefined; crates.io overrides for its required User-Agent) — first registry fetcher needing request headers.
- Enum-width-fixture updates: `db/test-utils.ts` `tallyRow()` gains the `ecosystem_cargo` slot; `board-queries.test.ts` tally assertions 17→18 FILTER columns, 3→4 ecosystem equalities; CLI `detect-step.test.ts` all-probes-fail assertions include cargo.

---

**2026-11-02 — Cargo (crates.io) ecosystem plan (docs)**

### Added

- **`docs/adr/0063-cargo-ecosystem.md`** (new): full plan for Rust/Cargo as the fourth ecosystem, **Proposed** — grounded in three live-verified facts (OSV crates.io records carry SEMVER-type ranges — confirmed on RUSTSEC-2020-0071; batch/detail endpoints accept the `crates.io` identifier; the crates.io API serves `max_version` + `repository` with only a `User-Agent` header). Zero new dependencies: `smol-toml` parses both `Cargo.toml` and `Cargo.lock`, `inferSemverBump()` is reused unchanged. One flagged decision point: crates.io's ~1 req/s fair-use policy — mitigated by constructing `CratesRegistryFetcher` at concurrency 1 (fail-soft by the existing writer erosion guard); a hard pacer is the follow-up if a real repo trips a 429. Two pre-existing non-compile-enforced ecosystem dispatches found during grounding (`mission-type-detector.ts:103-108`, `bump-inference.ts:246-249` — the ADR 0024 trap class) convert to exhaustive dispatch as part of the work. Migration `0009` (`ALTER TYPE ecosystem ADD VALUE 'cargo'`) planned dev-first. No implementation yet; detection order becomes npm → PyPI → Go → cargo.

---

**2026-11-02 — Production perf audit: bounded the per-request timing store (app)**

A production performance audit (Lighthouse run 41291155920 + live probes + Neon/region checks) found the read path healthy (all four audited pages 99–100 perf, warm LCP ≤ 922 ms, brotli, sin1 co-located with Neon) but one real defect: the per-request timing store (`app/src/lib/timing/store.ts`, ADR 0052 follow-up) grew without bound — `withTiming` records on every page, the only production consumer (`/missions`'s dev-only logger) reads nothing, and nothing ever deleted a request's entry.

### Changed

- **`app/src/lib/timing/store.ts`:** `getOrCreateStore()` now caps the module-level Map at `MAX_STORED_REQUESTS` (10,000) with oldest-inserted eviction — same pattern as `rate-limit-redis.ts`'s `MAX_FALLBACK_KEYS` — and a new `deleteStore()` supports explicit cleanup.
- **`app/src/lib/timing/log.ts`:** `logTimingsForRequest()` deletes the request's store after its final read in both terminal paths — the production early-return (the path that never reads; this is what bounds production) and the deferred `"full"` flush pass.
- **`app/src/lib/timing/store.eviction.test.ts`** (new): 6 tests covering cap eviction, update-without-eviction, delete no-op safety, and both terminal paths.
- **`docs/adr/0062-timing-store-bounded.md`** (new): decision, alternatives (stop-recording-in-prod rejected — `DEPTEND_TIMING_LOG=1` depends on collection; TTL sweep rejected — more code, no benefit). **Accepted 2026-11-02** — shipped in `0980558`, deployed as `dpl_71aWwSmd1i1KBcsc2W9eVWWfmLDb`, post-deploy live check green (all four pages 200 with unchanged payloads, 30/30 burst across `/` + `/missions`).

### Backlog pass (same day, part 2)

- **Per-segment timing completed for every read page (ADR 0052 follow-up):** `/`, `/org/[org]`, and `/repo/[owner]/[name]` now call the new `logRequestTimings()` wrapper (`app/src/lib/timing/log.ts`, request id resolved from the request scope); `/missions` was migrated off its explicit-reqId call so all four pages share one call shape. Validated against real infrastructure — production build + `DEPTEND_TIMING_LOG=1` + live Neon emitted full segment lines on all four pages (e.g. `/repo/…/deptend-go-test-fixture`: `repos:by-owner-name` 38.1 ms, `cache:missions:miss/db` 189.4 ms, `revive` 9.3 ms; `/` cold-start: `cache:repos:db` 5636.3 ms — Neon compute wake, previously invisible). Production telemetry stays off by default; set `DEPTEND_TIMING_LOG=1` in Vercel env to enable.
- **`pg_stat_statements` installed on the production Neon branch** (`CREATE EXTENSION` via Neon MCP, user-approved decision point; verified live: 83 statements tracked, `list_slow_queries` now returns real data — top entries are Neon-internal, no app-query red flags). Closes the audit's slow-query-harness gap; still absent on the dev branch.
- Per-repo pagination (backlog item 1) deliberately **not** built: bounded at 59 missions/repo against the `limit: 1000` ceiling; flagged for revisit if a large-repo ingestion ever lands.

---

**2026-10-31 — Status-check pass: hygiene fixes (CI pins, dead overrides, repo bookkeeping) (config + CI)**

A full status check (verification gate, CI runs, production URL probes, production-branch Neon reads) came back green across the board; the fixes below are the hygiene items it surfaced.

### Changed

- **`.github/workflows/ci.yml`:** the `build` job's `actions/checkout` and `actions/setup-node` pins raised from v4 to v7 — the 2026-10-30 dependabot wave (#4, #5, #18, #19) updated the other three jobs and `ingest.yml`, but the build job kept its v4 pins.
- **`package.json`:** the `pnpm.overrides` block was removed as a dead-config cleanup, then **restored in the same pass** — pnpm 9.15.0 (pinned via `packageManager`) still _reads_ the field (with a deprecation warning) even though it no longer silently honors `pnpm-workspace.yaml`'s `overrides:` key in this version, so removing the block made every `pnpm install --frozen-lockfile` fail with `ERR_PNPM_LOCKFILE_CONFIG_MISMATCH` (reproduced locally and in CI run 41146463217 before the restore). The block is version-load-bearing while `packageManager` pins 9.15.0; revisit only with a pnpm 10 migration. (A previous session's note claiming pnpm ≥9.15 ignores the field entirely was wrong — corrected 2026-10-31.)
- **AGENTS.md is now untracked (local-only, per Mico):** `git rm --cached AGENTS.md` + a `.gitignore` entry — the file must never be committed again. It remains on disk with all local edits (including the ADR 0056 sync) intact; git no longer tracks it, and this push removes the stale remote copy. Earlier CHANGELOG bullets describing AGENTS.md syncs were written while the file was still tracked; from 2026-10-31 on, AGENTS.md changes stay local-only and are never part of a commit.

### Housekeeping

- **All 6 stashes dropped** after per-stash inspection: stash@{0} (AGENTS.md MCP section, superseded by the local-only policy), stash@{1} and stash@{3} (lint-staged auto-backups of `caa972c` and `f14ed64`), stash@{4} ("tmp-final" — its migration-journal diff is byte-identical to shipped migration `0008_mission_scores_tier_index`), and stash@{2}/{5} (2026-09-05 / 2026-08-29 WIP snapshots from the audit and perf passes whose outcomes shipped — ADRs 0054/0055 flipped, `57acc03` in history — and which sat two months past any plausible recovery window).

---

**2026-10-30 — ADR 0056 flipped to Accepted: Upstash Redis rate limiter live-verified in production (config + docs)**

Upstash credentials configured everywhere the ADR requires them (Vercel prod/preview/development, GitHub Actions secrets, both `.env.local` copies), a forced production redeploy served the fresh env, and the limiter was live-verified against production with a real authenticated session — evidence in `reports/adr-0056-verification/2026-10-30/evidence.md`.

### Changed

- **Vercel:** `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` added on production/preview/development (verified via Vercel MCP); forced redeploy `dpl_BGxL6XoKLAG2WY7nGeJ3e5PT9Zjx` (commit `e0a667eb`) READY so running functions pick them up.
- **GitHub Actions:** both `UPSTASH_*` secrets created (verified via `gh secret list`).
- **Pre-flight against the real Upstash** with the app's exact `@upstash/redis`/`@upstash/ratelimit` versions: `PONG` in 275 ms; 5/min sliding-window probe allowed exactly 5 then denied 2; probe keys cleaned up. Redis confirmed empty (`dbsize 0`) before the live run — the limiter only initializes on the first authenticated mutating request.

### Fixed

- **ADR 0056: Proposed → Accepted** with an evidence-backed Verification section: 21 same-origin authenticated POSTs to a mission-action route (random UUID → no mutation possible) → #1–20 pass the gate (404 on lookup), #21 → **429 with `Retry-After: 33`** at the configured 20/min threshold; post-burst Redis scan shows `ratelimit:mission-action:SpIob:<window>` counting down its 60 s TTL — proof production runs the Upstash-backed limiter, not the in-memory fallback. The two uncorroborated 2026-09-23 verification bullets ("verified rate limit headers on preview", "100 concurrent requests from different IPs") are retracted in the ADR: the header claim was never evidenced, and a per-login limit is not reproducible with distinct IPs from one machine/identity. Per §0.1/§10, claims are now scoped to what was actually demonstrated.
- **AGENTS.md:** §2's ADR 0056 status bullet and the ADR index blurb updated to Accepted; §5's env-var table gained the two `UPSTASH_*` rows.

---

**2026-10-30 — Dependabot npm ecosystem restored & scoped; Dependabot PR review pass (config + docs)**

Nine open Dependabot PRs reviewed against live CI runs and Vercel deploy logs and fully resolved the same day — outcomes finalized below as the successor PR #20 merged (an earlier draft's "main drift" failure diagnosis was corrected; see the ADR 0058 update section and the correction comment on #13).

### Changed

- **`.github/dependabot.yml`: npm ecosystem entry restored** — git history shows it existed from `25c91290` (2026-08-26, ADR 0036's hygiene pass) until `63f66e48` (2026-09-19) dropped it, after which Dependabot never rebased or re-evaluated the npm PRs it had already opened; they rode stale for six weeks on pre-ADR-0059 branches with no CI gate. The restored entry keeps the `minor-and-patch` group, weekly Monday 06:00 schedule, and limit 5; ignores majors of `next`/`typescript`/`vitest` (each is a deliberate migration on this project, not a merge-and-see bump — drop an ignore entry when one is scheduled); and labels PRs with the existing `dependencies` label (Dependabot fails outright on a nonexistent label). Recorded as the update section in ADR 0058.
- **PRs #7, #8, #9, #10 closed** with branches deleted (TypeScript 6, Next 16, @types/node 26, vitest 5): none carried a CI run; #8 failed typecheck (14 × TS2554 at the `revalidateTag` call sites) and its Vercel deploy, #7's Vercel deploy failed, #9/#10 predate the four-job CI split. Each closure comment points at the deliberate-migration path.
- **PRs #4, #5, #18, #19 approved and squash-merged** after re-basing each onto main and re-verifying green: checkout v4→v7 (`40604bc8`), setup-node v4→v7 (`04a4efcf`), upload-artifact SHA→SHA v7.0.2 (`521982bb`), action-send-mail v3→v23 (`bb214812`; inputs verified against the v23 action.yml). **#13 was closed by Dependabot itself** when the config landed; its successor **#20** (20 grouped minor/patch updates: next 15.5.28 within v15, react 19.3.1, typescript-eslint 8.72.1, drizzle-orm 0.45.4, …) was approved and merged (`80163de5`) after committing the `prettier-plugin-tailwindcss` 0.6→0.8 class-ordering reformat (33 files, churn-only) to its branch — that bump, not `main` drift, was what failed `format:check` on #13.

### Fixed

- **AGENTS.md:** §12 gained the dependabot-PR trap (path filters don't cover sub-package manifests; a removed ecosystem entry means never-rebased PRs; missing-label failure shape), and the ADR index's 0058 blurb cross-references the new update section.

---

**2026-10-29 — ADR 0060 flipped to Accepted: Web Analytics live verification (docs-only)**

Live verification landed for ADR 0060 (`vercel-web-analytics`); no code changes.

### Changed

- **ADR 0060: Proposed → Accepted**, evidence attached in its Live verification section: production (running `b9e95e7`, which includes `f9d4b0a`) serves the insights script — `GET /_vercel/insights/script.js` returns 200 and the page injects the per-project path `/_vercel/insights/<hash>/script.js` at hydration; `POST /_vercel/insights/view` returns 400 (endpoint present, not the 404 of a disabled feature); a real-browser check shows the script fetched with `window.va` active; `count_pageviews` reports **11 visitors / 11 pageviews** since enablement (10 strictly after 2026-10-05) across `/`, `/missions`, `/repo/[owner]/[name]`, and the `/api` catch-all — far inside the 50,000/month Hobby allowance.
- **Correction folded into the ADR:** the injected script tag carries no `nonce` attribute — the earlier "nonce-stamped" wording was wrong; CSP compliance comes from same-origin `script-src 'self'` (ADR 0037), which covers external same-origin scripts without a nonce. No policy change needed or made.
- **AGENTS.md:** the ADR index now runs through 0061 (0061 shipped Accepted on 2026-10-22 but the index still said "through 0060") and §3's tree line matches.

---

**2026-10-22 — Ingestion & scoring audit fixes (ADR 0061)**

Six fixes from the 2026-10-22 `packages/core` audit, one per finding:

### Added

- **EPSS exploitability scoring, actually implemented (ADR 0039 was Accepted but never built):** new `ingestor/epss.ts` — CVE aliases harvested from OSV records, batch-queried against FIRST's free EPSS API after the detail fetches, scores stamped onto advisories before the upsert (fail-soft, warn-and-continue). Impact scorer's existing EPSS boost now receives real data. `scripts/backfill-epss.mjs` backfilled existing rows — production 167/172 advisories now carry an `epss_score` (the 5 gaps are structural: no CVE alias, or pre-EPSS CVE).
- **CVSS v4.0 base-score support** in `ingestor/cvss.ts`: full port of FIRST's cvss-v4-calculator (macrovector lookup + mean-distance refinement; threat/environmental/supplemental metrics), differentially verified 18/18 against FIRST's own implementation and the official Python `cvss` library. PYSEC-2026 advisories that previously sat at severity `unknown` (impact floor 1.0) now score from their actual vectors (8.9/7.6/6.9).
- **Stale-`running` recovery:** `resolvePending()` re-queues repos stuck at `ingestionStatus: 'running'` past `STALE_RUNNING_HOURS` (default 2h) — a cancelled/crashed workflow run used to wedge a repo at `running` forever.

### Changed

- **OSV batch queries are version-filtered when a lock file was parsed:** `querybatch` now carries each dependency's lock-file-resolved version (ADR 0038), so a patched install stops matching its package's historical advisories. Matching links are labeled `match_method: "version_resolved"`; lock-less repos keep the conservative name-only behavior.
- **`dep_update` missions now fetch breaking-change/migration-guide signals** (previously `vulnerability_fix` only), un-capping them from structural `low` confidence.
- **Registry-metadata erosion guard:** a transient npm/PyPI/Go registry failure no longer overwrites stored `latest_version`/`is_deprecated` with null/false — the upsert splits into with/without-metadata groups with different SET clauses. Same guard on `advisories.epss_score` (COALESCEd against the stored value).

# Changelog

All notable changes to DepTend, condensed to one entry per phase.

**Conventions used here:**

- No semver; `package.json`'s version has stayed `0.0.1` throughout; a fake version number per entry would misrepresent a project that's never cut a release. Entries are dated by phase-completion date instead.
- This is a **condensed** summary; major, user- or developer-facing changes only. For full detail, alternatives considered, and retroactive fixes, see the corresponding ADR(s) linked in each entry, or the phase status docs for Phases 0–6.
- Ordered newest first.

---

**2026-10-22 — Documentation audit: contradiction cleanup (docs-only)**

Repo-wide docs audit against source and git history. No code changes.

### Fixed

- **CHANGELOG corruption repaired (2026-09-16 entry):** the "Fix ingest and weekly perf workflows" header had lost its body — its three Fixed bullets (the `pnpm/action-setup` SHA, the perf `--output-path` duplicate, the deleted `test.yml`) survived only in commit `e244ff3`; restored from git history. The headerless 2026-09-06 DB-query-split entry got its header back, and a stale duplicate of the subscriptions entry's Changed block sitting between them was removed.
- **README:** the CLI section now says it imports `@deptend/core` (it does, `workspace:*`), replacing the false "independent, cross-verified implementations" claim; the "refined by migration-guide data once that's ingested" effort clause is dropped (the signals ship via ADR 0029, which the README never covered); the data-model tree line names README.md.
- **AGENTS.md:** ADR index runs through 0060 (with 0056/0057's Proposed status and the shipped-code-vs-missing-verification distinction spelled out); §3 layout tree updated to the real package/workflow/route listings; §5 `GITHUB_TOKEN` row marked set-in-production; §11's confidence rule restated as the pure flag count over the six real flags (was "all four flags"); §12's ledger rule now matches the `deptend-neon-ops` skill ("All ledger fixes are insert-only", not "never INSERT"); §13 stale known-issues cleaned (error-boundary issue marked resolved, GH_INGEST_TOKEN history dated, "six routes" → ten).
- **`docs/data-model/README.md`:** 0.1.9 row added for ADR 0045's migration `0008` tier index (the table stopped at 0.1.8 while `0008` has shipped since 2026-09-20); the `notification_subscriptions` section no longer claims GitHub-Issue delivery exists — `github_issue_number` is a reserved NULL column, no delivery mechanism is wired up.
- **ADRs 0007 and 0029:** correction notes added where the Phase-2 text predates ADR 0017/0018's ranking rework and ADR 0032/0038's confidence changes; the original text stays as the historical record.
- **`.env.example`:** "deptend.dev" header and `GH_REPO` comment updated; the `GITHUB_TOKEN` comment no longer claims it's unset in Vercel (it is set, verified 2026-09-25) and cites ADR 0030 instead of a deleted Roadmap doc.
- **`IDEA.md` (untracked):** stale Phase-6 snapshot updated (npm+PyPI → three ecosystems, 380 → 1,100+ tests, the confidence limitation restated to its real current cause).
- **`reports/perf/2026-09-04-prod-vs-dev/score-divergence-root-cause.md`:** stale `deriveConfidence()` line-number pointer replaced with the module path.

### Cleanup

- `.opencode-tasks/` retained and now listed in §3: its five staged tasks were all executed in `f2cbd93` (2026-09-26, PR #17; TASK-01 as the documented diagnosis it specified), and the directory is the audit's paper trail under §12's evidence rule. `.agent-locks/` holds two expired locks (git-ignored; safe to delete locally).

---

**2026-10-04 — Vercel Web Analytics**

### Added

- **`@vercel/analytics@^2.0.1`** in `app/package.json` + **`<Analytics />`** (from the `@vercel/analytics/next` App Router import) mounted in `app/src/app/layout.tsx` after `<Providers>` — audience-level analytics (page views, referrers) on every route from one mount point. First-party to the existing Vercel Hobby hosting; free within 50,000 events/month (overage pauses collection, never bills — zero-budget compliant). CSP needed no change: the script is served same-origin (`/_vercel/insights/script.js`), covered by the nonce-based `script-src 'self'` (ADR 0037). No cookie banner introduced (no cookies at the Hobby tier). Install run with pnpm, not npm (workspace-member rule). ADR 0060 (Proposed — flips to Accepted after deploy + enablement live verification).

---

**2026-09-27 — Weekly performance audit #11 fix (assert-glob defect + cold-start mitigation)**

### Fixed

- **Weekly performance audit failed on 2 phantom pages every run** (audit #11, run 36304685824, reported "3 page(s) failed thresholds" when only 1 was a fresh measurement): the assert step globbed `reports/perf/*.json`, which also matched `local-root.json` / `local-root-warm.json` — stale local-measurement artifacts committed at the directory's top level in f2cbd93 as the TASK-01 evidence. The glob now reads only the run's own `*.report.json` outputs (with a `shopt -s nullglob` + empty-set guard so a Lighthouse-step failure can't pass silently), and the evidence files moved to `reports/perf/2026-09-25-cold-start-evidence/` (preserved, not deleted; CHANGELOG TASK-01 path updated). `.github/workflows/perf.yml`.
- **Weekly audit's first audited page paid the Vercel Hobby function cold start** (root LCP 1016ms on the 09-19 pass → 2219–3224ms on every run since, reproduced exactly by local runs against prod; no `app/` code changed in the window — last touch 09-10, the passing run served the same build): the four pages run sequentially with `/` first, so `/` always absorbed the ~1–2s cold start while the remaining three (warmed by that pass) scored 99–100 — a cold-start lottery the single-run assert measured as a page regression. New **Warm Vercel functions** step curls all four pages before the measured pass (verified live: after ~40 min idle, first request TTFB 0.97s → 0.19s warm). AGENTS.md §9 updated in the same pass. Live-verified end-to-end post-push: dispatched run 37165571897 (2026-10-04) green — the assert step measured exactly the four fresh slugs (no phantom `local-root` entries), root LCP 1059 ms / score 98 vs 2219–3224 ms on every pre-fix run since 09-19.

---

**2026-09-27 — Circuit breaker rework (label auto-create)**

### Fixed

- **Ingest circuit breaker silently produced no issue** (decision point flagged in the 2026-09-27 audit; resolved: rework the condition, not label pre-creation in repo config): `gh issue create --label "ops:ingest-failure,blocker"` fails outright when a label doesn't exist (no auto-create; no issue created) and the `|| true` on the create swallowed that failure — a real 3-consecutive-failure event would have raised nothing, since neither label existed in the repo. Both labels are now created idempotently inside the breaker step before the issue create, and the create's failure is no longer swallowed. `.github/workflows/ingest.yml`.

---

**2026-09-26 — NaN-hardened scoring, CI build gate, header hardening**

### Fixed

- **NaN-poisoned mission scores** (found live by the dependabot bump PR's failing CI run 36219595599 — `expected NaN to be greater than or equal to 0` at `cli/src/property.test.ts:503`): the EPSS boost multiplied the impact score by `NaN` behind an `epss_score != null` guard (true for `NaN`), and the scorers' `Math.min(Math.max(x, 0), 10)` clamps pass `NaN` straight through. Fixed class-wide with a shared NaN-safe `clampScore()` (`packages/core/src/scorer/impact.ts`) used by all four clamp sites across the three scorers; the EPSS boost now fires only on finite `epss_score` values, mapping `NaN` to the same conservative floor as the `unknown` severity fallback. Property test unchanged (it caught the real bug); deterministic unit tests pin the NaN path. ADR 0059.
- **`X-Powered-By: Next.js` removed** (`poweredByHeader: false` in `app/next.config.ts`) — framework disclosure on every response, inconsistent with the H1 header hardening. Verified live on a local production build: header absent, all other headers intact. ADR 0059.

### Changed

- **CI gains a `build` job** (`.github/workflows/ci.yml`): a full `next build` on every push/PR, parallel with `test` after `lint-and-typecheck`. CI previously verified lint/typecheck/tests only, so a build-breaking regression in `app/` surfaced as a failed Vercel deploy instead of a red CI run. No `DATABASE_URL` needed at build time (lazy DB singleton). ADR 0059.

---

**2026-09-25 — Patch the 6 production-dependency vulnerabilities**

### Fixed

- **Four high + one moderate advisories in prod deps cleared** (`pnpm audit --prod` now reports only the documented `cli` false positive; was 1 low | 1 moderate | 4 high on HEAD `07e5435`):
  - **`smol-toml` `^1.7.0` → `^1.7.1`** (resolved 1.9.0) in root `dependencies` — the untrusted-manifest parser the ingestion pipeline runs against public repos' `pyproject.toml` files; the DoS advisory (GHSA-7w5x-hrqm-74c2, high) is in this project's exact threat model.
  - **`sharp` 0.35.3 → 0.35.4** (GHSA-rgj7-g3m4-5g8c, high) — the ADR 0036 override bumped to `^0.35.4`; `sharp` itself stays transitive via `next`.
  - **`browserslist` 4.28.5 → 4.29.1** (GHSA-c83g-rgw3-j3cx / GHSA-73wf-gq98-2v4g, high) and **`baseline-browser-mapping` → 2.11.26** (GHSA-w5vr-8v7q-w6rv, moderate) — transitive chain fixed via pnpm `overrides`, not by adding them as direct dependencies.
- **`cli` advisory (GHSA-6cpc-mj5c-m9rq, low) documented as a false positive.** Registry name-collision with `@deptend/cli`'s unpublished name: `pnpm why cli` returns empty, no installed package, empty paths. Not fixable by a version bump; it is what keeps `pnpm audit --prod` at exit 1 (1 low) — the CI advisory step's noise is real signal now that this is documented.

### Added

- **`packages/core/package.json` declares its own `dependencies` block** (ADR 0044 Decision 1, implemented): the six packages core imports — `@neondatabase/serverless ^1.1.0`, `@renovatebot/pep440 ^5.0.0`, `@yarnpkg/lockfile ^1.0.0`, `drizzle-orm ^0.45.2`, `semver ^7.8.5`, `smol-toml ^1.7.1` (matching root's block; lockstep rule applies). The ADR was Accepted 2026-08-29 but the block was never added until now; the acceptance check it cites — root's `dependencies` temporarily removed, clean `pnpm install` from a wiped `node_modules`, `pnpm --filter @deptend/core build` — was run for real this time and passes with a clean `dist/`.

### Changed

- **Dead `drizzle-orm` / `@neondatabase/serverless` entries removed from `app/package.json`** (ADR 0044 Decision 2): zero direct imports in `app/src/` (ADR 0012 keeps all Drizzle query-building in core); both resolve transitively via the `@deptend/core` workspace dependency. No-op at install time (pnpm dedupes), a real change to the manifest contract.

- **Overrides now live in two places, identical sets, lockstep rule applies (ADR 0044 pattern).** `overrides:` was added to `pnpm-workspace.yaml` (pnpm ≥10's settings home) while `pnpm.overrides` stays in root `package.json` (ADR 0036's documented home) — both carrying `postcss ^8.5.23`, `nanoid ^3.3.18`, `sharp ^0.35.4`, `browserslist ^4.28.7`, `baseline-browser-mapping ^2.11.0`. Rationale, from isolation tests on the pinned pnpm 9.15.0: a `pnpm-workspace.yaml`-only install does **not** apply overrides (sharp stayed 0.35.3, browserslist 4.28.5, no `overrides:` written to the lockfile settings), while `package.json#pnpm.overrides` is still applied **despite its deprecation WARN** ("The 'pnpm' field in package.json is no longer read by pnpm" — the WARN is cosmetic; the lockfile's recorded override values prove the field is still applied). Keeping the yaml entry means a future pnpm ≥10 bump (where the WARN becomes real) takes over seamlessly instead of silently dropping all overrides. On that bump, remove `package.json#pnpm` and keep the yaml entry.

---

**[Unreleased] — Ingest workflow hardening & observability; 2026-09-25 fix pass**

### Fixed

- **Home page `/` performance regression diagnosed (TASK-01)** — Lighthouse evidence (`reports/perf/2026-09-25-cold-start-evidence/local-root.json`, `local-root-warm.json`; originally committed at `reports/perf/local-root{,-warm}.json`, moved 2026-09-27 — they sat in the weekly audit's assert glob and phantom-failed every run) shows the LCP breakdown is TTFB ~130–175 ms + elementRenderDelay ~2140 ms: the DB render is fast (7 chunks all arrive within ~180 ms of headers; TBT=0, bootup=0) and the regression is **Vercel Hobby function cold start + first-visit-after-idle**, not the page render — the DB-free `/api/bogus` route paid the same ~1.5 s cold. Root cause documented; no code change gamed the thresholds.
- **`rate-limit-redis.ts` failure modes (TASK-02)** — lazy per-kind limiter init (module-load init was the §12 build-time-eval class; env-absent fallback re-evaluated per cold instance, thrown Redis construction retried after cooldown), `limit()` wrapped in try/catch with a deliberate **fail-open** on Redis errors (rate limiting is abuse protection, not a security boundary), bounded fallback Map (`MAX_FALLBACK_KEYS` eviction). New colocated `rate-limit-redis.test.ts` (9 tests).
- **6 production-dependency vulnerabilities patched (TASK-03)** — 4 high + 1 moderate: `smol-toml` ^1.7.1 (DoS in the untrusted-manifest parser), `sharp` ^0.35.4, `browserslist` ^4.28.7, `baseline-browser-mapping` ^2.11.0 via overrides; `pnpm.audit --prod` now exits 0 except the documented `cli` false positive (GHSA-6cpc-mj5c-m9rq, not installed, empty paths). Finding: pnpm 9.15.0 still reads `package.json#pnpm.overrides` despite the deprecation WARN (proven live by lockfile settings); overrides live in BOTH `package.json#pnpm` and `pnpm-workspace.yaml` until a pnpm ≥10 bump.
- **ADR 0044 implemented (TASK-04)** — `packages/core/package.json` gains its own `dependencies` block (six packages, matching root's, smol-toml ^1.7.1); `app/package.json` loses the unused `drizzle-orm`/`@neondatabase/serverless`; the acceptance check (root's deps removed, clean install, core build) was run for real and passes.
- **Docs drift repaired (TASK-05)** — ADRs 0054 and 0058 flipped to Accepted with attached live-verification evidence; AGENTS.md §5/§13 updated: migration 0005 is applied to production (all 8 hashes verified), `GITHUB_TOKEN` is set in production.

### Fixed (ingest workflow hardening — carried from the previous [Unreleased])

- **`ingest.yml`: action pins → major version tags.** Replaced SHA pins for checkout, pnpm/setup, setup-node with `@v4` to prevent silent rot (root cause of 6-day outage 2026-09-10..16).
- **Pre-flight DB check: `sql.query()`, not `sql()`.** The pre-flight step's Node DB connectivity check called the Neon client conventionally; the installed `@neondatabase/serverless` 1.1.0 is tagged-template-only, so the call threw at runtime and killed the 2026-09-24 08:57 UTC cron (run 35978272261) in Pre-flight validation, before ingestion started. Fixed to `sql.query('SELECT 1')` (verified against the real Neon connection from `.env.local`), with a colocated workflow regression test (`scripts/ingest-workflow.test.js`) that extracts the `node -e` snippet from `ingest.yml` and executes it against the real 1.1.0 API shape. See ADR 0058's 2026-09-24 correction.

### Added

- **Pre-flight validation step** in ingest workflow — validates `GH_INGEST_TOKEN`, `DATABASE_URL`, OSV API, GitHub API before ingestion starts.
- **Integration test** in CI — runs full ingestion against `SpIob/deptend-go-test-fixture` on merge to main, after lint + typecheck + test pass.
- **Circuit breaker** — creates GitHub issue after 3 consecutive scheduled failures.
- **Dependabot config** — weekly GitHub Actions updates.
- **Workflow status badges** in README.

---

**2026-09-20 — Refactor: type safety, rate limiting, concurrency, CI hardening**

### Added

- **TypeScript type checking for `scripts/` directory** (ADR 0055) — `scripts/tsconfig.json` with `checkJs: true` catches const reassignment, variable shadowing, and dead code at compile time. Added `pnpm --filter scripts typecheck` to root `typecheck` script.
- **Upstash Redis rate limiter** (ADR 0056) — replaces in-memory `Map`-based limiter with distributed Redis-backed sliding window (`@upstash/ratelimit`). Falls back to in-memory when env vars not set. Requires `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` secrets.
- **Mission writer advisory lock** (ADR 0057) — `pg_advisory_xact_lock(hashtext(repoId))` at start of `generateMissionsForRepo` transaction prevents duplicate missions from concurrent ingestion runs. No schema migration required.
- **CI/CD pipeline hardening** (ADR 0058) — split monolithic CI into parallel `lint-and-typecheck` / `test` jobs with path-based triggers; explicit defaults for all `workflow_dispatch` inputs; explicit bash defaults for all optional inputs.

### Changed

- **Rate limiter functions now async** — `checkRepoSubmissionLimit` and `checkMissionActionLimit` return `Promise<RateLimitResult>`. All 10 mutating API routes, `route-gate.ts`, and test harness updated to `await` the calls.
- **CI workflow split into parallel jobs** — `lint-and-typecheck` (fast feedback) → `test` (full suite, needs lint-and-typecheck) → `integration-test` (main only, needs test). Path-based triggers exclude docs, ADRs, config-only changes. The ci.yml `smoke` job moved to `health-check.yml` (every 6h) with the fixture page added and the full 200 + non-404-body contract inherited — see ADR 0058.
- **Ingestion workflow** — enhanced pre-flight validation (token format, target-repo access, DB connectivity, OSV reachability, GitHub rate limit headroom). Explicit defaults for all `workflow_dispatch` inputs.

### Fixed

- **Mission writer duplicate missions under concurrency** — advisory lock serializes `generateMissionsForRepo` per repo.
- **Ingestion workflow empty `triggered_by` on cron** — explicit `${INPUT_TRIGGERED_BY:-cron}` default.
- **Workflow YAML syntax** — `@v4` tags for all actions, quoted `on:` keys, proper `if:` syntax.

### Tests

- **Expanded `scripts/ingest.test.js`** — 27 tests covering `resolvePending`, `resolveDueRepos`, `resolveById`, `resolveByUrl`, `parseArgs`, `argValue`, `intEnv`, plus regression test for c32878f const-reassignment bug.
- **All existing tests pass** — 787 core, 218 app, 113 cli tests pass; scripts: 34 passed, 4 skipped (38 total; `integration.test.js` is skipped outside Actions).

### Documentation

- **ADR 0055** — TypeScript type checking for scripts/
- **ADR 0056** — Upstash Redis rate limiter
- **ADR 0057** — Mission writer advisory lock
- **ADR 0058** — CI/CD pipeline hardening

---

**2026-09-16 — Fix ingest and weekly perf workflows (no successful scheduled run since 2026-09-06)**

### Fixed

- **`ingest.yml`: invalid `pnpm/action-setup` pin.** The SHA `a7487c7e89a1bdf49e1f3899f51c77a5c6d5b5d1` introduced in the 2026-09-10 hardening commit never resolved to a real ref, so every scheduled ingest from 2026-09-10 through 2026-09-16 died during job setup ("Unable to resolve action"), before the retry loop or the failure-email step could run. Corrected to the real `v4.1.0` commit `a7487c7e89a18df4991f7f222e4898a00d66ddda`, verified against the tag object via the GitHub API.
- **`perf.yml`: duplicate `--output-path`.** Passing the flag twice (`.json` and `.html`) collapses into an array that Lighthouse rejects with "cannot be written to"; the weekly audit never succeeded since its creation (2026-09-06 and 2026-09-13 failed identically). Now a single `--output-path "reports/perf/${slug}.json"`; with multiple output types Lighthouse strips the extension and writes `${slug}.report.json` + `${slug}.report.html`, which the threshold glob and artifact upload still match.
- **Deleted `.github/workflows/test.yml`.** Leftover "Hello World" debug workflow from the 2026-09-10 YAML troubleshooting; was running on every push.

### Earlier failures in the same gap, already resolved

- 2026-09-07 ingest: `NpmRegistryFetcher is not defined`, fixed same day in `5d56301`.
- 2026-09-08 through 2026-09-10 ingest: `GH_INGEST_TOKEN` returned HTTP 401 against public repos (three consecutive runs). Secret regenerated 2026-09-16.

### Noted

- Setup-phase workflow failures (unresolvable action refs) execute zero steps, so the email-on-failure step never fires. This is why the ingest outage produced no alert mail; GitHub's native failed-workflow notifications are the backstop.

---

**2026-09-06 — DB query module split: queries.ts → board-queries.ts + directory-queries.ts + test-utils.ts**

Split the 866-line `packages/core/src/db/queries.ts` into three focused modules plus a shared test utility, reducing complexity and improving navigation. No behavior changes — all 784 core tests and 198 app tests pass.

### Changed

- **`queries.ts` slimmed 866 → 218 lines** — keeps only the shared five-table join (`missionJoinRows`, `toMissionWithScore`), `createReadonlyDb`, fetch-everything path (`getMissionsWithScoresByStatus`, `getRepoMissionsWithScores`), plus re-exports from new modules for backward compatibility.
- **`board-queries.ts` (new, ~400 lines)** — owns the ADR 0031 paginated mission board: SQL fragments (`BOARD_SEVERITY_EXPR`, `BOARD_TIER_EXPR`, etc.), `buildBoardConditionParts`, `boardOrderBy`, `buildBoardTallySelect`, `runBoardTally`, `fetchBoardPage`, `getBoardMissionsWithScoresPage`, `getRepoBoardPage`. Ordering-parity comments (ADR 0017/0018) move with it.
- **`directory-queries.ts` (new, ~280 lines)** — owns directory/count queries: `getIndexedRepoCount`, `getTotalRepoCount`, `getSkippedRepos`, `getRepoDirectorySummary`, `getRepoEcosystems`, `getRepoDirectoryBase` (with ADR 0053 LEFT JOIN + COALESCE fix).
- **`test-utils.ts` (new, ~240 lines)** — shared fake-transport infrastructure (`makeDb`, `flatten`, `bySql`, fixtures, `boardRouter`, `tallyRow`) extracted from `queries.test.ts` so both new test files reuse it without duplication.
- **`query-types.ts`** — added missing public types: `BoardFilters`, `BoardFacets`, `BoardPage`, `BoardSortMode`, `RepoDirectorySummary`, `SkippedRepo`, `RepoDirectoryOptions`.
- **`package.json`** — added exports for `./db/board-queries.js`, `./db/directory-queries.js`, `./db/test-utils.js`.

### Test changes

- **`queries.test.ts`** slimmed 905 → 74 lines (only fetch-everything path tests)
- **`board-queries.test.ts`** (new, 430 lines) — ordering parity, filters, pagination, result shaping, per-repo board page, live-Postgres block
- **`directory-queries.test.ts`** (new, 324 lines) — directory summary, ecosystems, per-repo severity counts, ADR 0053 LEFT JOIN guard, live-Postgres block
- All tests use shared `test-utils.ts` infrastructure

### Verification

- Typecheck (core + app + cli): clean
- Tests: 784 core + 198 app = 982 tests pass
- Lint: clean for new files
- Format: clean

---

**2026-09-06 — Scorer complexity reduction: split mission-scorer, deduplicate floor extraction, data-driven mission copy**

Reduced `packages/core/src/scorer/` complexity by splitting the 605-line `mission-scorer.ts` into four focused modules, deduplicating version-floor logic used by `mission-type-detector.ts`, and refactoring `mission-copy.ts` to a data-driven template approach. No behavior changes — all 176 scorer tests pass, snapshots lock all 4 mission types.

### Changed

- **`mission-scorer.ts` split into four modules** (605 → 133 lines orchestration + 3 new focused files):
  - `bump-inference.ts` (253 lines) — semver/PEP440 floor extraction (`extractVersionFloor`) and bump inference (`inferSemverBump`, `inferPep440Bump`, `inferBumpForEcosystem`). Reused by `writer.ts` (ADR 0029) and `mission-type-detector.ts`.
  - `input-mappers.ts` (66 lines) — pure `buildImpactInputs`, `buildEffortInputs`, `buildEcosystemValueInputs`.
  - `confidence.ts` (82 lines) — `deriveConfidenceFlags`, `deriveConfidence`, `buildConfidenceNotes`.
  - `mission-scorer.ts` (133 lines) — only `computeMissionScore()` orchestration + types.

- **`mission-type-detector.ts` deduplication** — removed local `extractVersionFloorForType` (45 lines of duplicated semver/PEP440 floor logic); now imports shared `extractVersionFloor` from `bump-inference.ts`.

- **`mission-copy.ts` data-driven templates** (261 → 195 lines) — replaced 4× `build*Title/Description/ActionHint` function sets with a single `TEMPLATES` record keyed by `MissionType`. Shared helpers (`ecosystemLine`, `severityLine`, `osvLine`, `bumpDescriptor`, `reasonText`) eliminate repetitive string construction. Adding a 5th mission type now requires ~10 lines instead of 4 new functions.

### Tests

- All 176 scorer tests pass (7 new snapshot tests added locking output for all 4 mission types: `vulnerability_fix` with/without fix, `dep_update`, `maintenance` ×3 reasons, `license_issue`)
- Typecheck, format clean
- No runtime behavior changes — snapshots confirm exact output parity

---

**2026-09-06 — Notification subscriptions: simpler core, faster directory queries**

Simplified `packages/core/src/notifications/subscriptions.ts` (93 → 94 lines, +1 export, −1 export, removed dead default) and switched directory/board read paths from `getUserSubscriptions()` (full rows) to `getSubscribedRepoIds()` (just repo IDs in a Set, mirroring `getBookmarkedRepoIds`). The `unsubscribeFromRepo` return type now matches the `bookmarkRepo`/`unbookmarkRepo` pattern (`"unsubscribed" | "not_subscribed"` instead of `boolean`).

### Changed

- **Removed duplicate JS default** in `subscribeToRepo` (line 35) — the DB column already has `ARRAY['new_mission', 'claimed', 'resolved']` as its server-side default; the route validates `eventTypes` before calling core, so the JS default was only hit on empty body and was redundant.
- **`unsubscribeFromRepo` returns discriminated outcome** (`"unsubscribed" | "not_subscribed"`) so the route can return 404 for "never subscribed" without an extra SELECT — same pattern as `unbookmarkRepo` returning `"not_bookmarked"`.
- **Added `getSubscribedRepoIds(db, userLogin): Promise<Set<string>>`** — selects only `repo_id` (index-only scan via `idx_notification_subscriptions_user_login`), returns a `Set` for O(1) membership checks. Replaces `getUserSubscriptions` which returned full `NotificationSubscription[]` rows.
- **Deleted `getUserSubscriptions`** — only caller was `queries.ts` (for `isSubscribed` flag); directory queries now use the more efficient `getSubscribedRepoIds`.

### Updated call sites

- `packages/core/src/db/queries.ts` — `getRepoDirectoryBase` uses `getSubscribedRepoIds`
- `packages/core/src/db/directory-queries.ts` — `getRepoDirectoryBase` uses `getSubscribedRepoIds`
- `app/src/app/api/repos/[id]/notifications/unsubscribe/route.ts` — handles new outcome type

### Tests

- All 198 app route tests pass (subscribe + unsubscribe)
- All 15 `directory-queries.test.ts` tests pass (updated mock fixture to pass repo IDs directly)
- Typecheck, lint, format clean

---

**2026-09-05 — Production audit fixes: per-repo `aria-label` on bookmark/notification toggles, `/api/*` 404 JSON envelope, `/missions?page=N` no longer flashes an empty board**

The 2026-09-05 end-to-end production audit (against
`deptend.vercel.app`) found three independent defects — one in a11y,
one in the API surface, one in the mission-board page rendering.
All three are fixed in ADR 0054; nothing else changes.

### Fixed

- **Bookmark and notification toggles shared one `aria-label` across every card on a multi-repo page** (ADR 0054,
  `app/src/components/bookmark-toggle.tsx`, `notification-toggle.tsx`).
  On `/` and `/org/[org]`, every card's toggle button announced the
  same "Sign in with GitHub to bookmark this repo" to a screen
  reader, with no way to tell them apart. Each toggle now takes a
  required `repoFullName` prop and announces "Sign in with GitHub to
  bookmark `<owner>/<name>`" (and the equivalent signed-in /
  notification-subscription states). `NotificationToggle` got the
  same treatment plus an `aria-label` on its previously-label-less
  signed-in state.

- **Unmatched `/api/*` paths returned HTTP 200 with the HTML 404
  page** (ADR 0054, `app/src/app/api/[...slug]/route.ts`).
  `POST /api/repos/precheck` (any body) used to return 200 with
  `content-type: text/html` and the top-level 404 page's body, so
  any client doing `await res.json()` threw a `SyntaxError` while
  the matching `Response.ok` check returned `true` and masked the
  error. The new catch-all is the API-side analog of
  `app/src/app/[...slug]/page.tsx` (ADR 0048): every method returns
  404 with a JSON envelope `{"error":"Not found."}`. Real routes
  match first; the catch-all is a peer, not a replacement.

- **Out-of-range `?page=` on `/missions` flashed an empty board for
  ~1 second** (ADR 0054, `app/src/lib/mission-board-query.ts`,
  `app/src/app/missions/page.tsx`). `?page=99` against a 4-page
  board used to render the page header + an empty mission list,
  then redirect to `?page=4` via `<meta http-equiv="refresh">` —
  the streaming RSC `redirect()` cannot commit a real HTTP 307 once
  the stream is half-sent, so the user saw the empty state for the
  full meta-refresh delay. New `clampPageNumber(page, pageCount)`
  helper clamps the page number to the valid range and the page
  renders the correct content on the first byte; the URL bar keeps
  `?page=99` until the user clicks a pagination link, which then
  carries them to the canonical page. The 5 clamp cases are
  unit-tested in `mission-board-query.test.ts`.

### Verification

- `pnpm typecheck`, `pnpm test` (190 app / 774 core / 40 cli / 8
  scripts), `pnpm lint --max-warnings 0`, `pnpm format:check`, and
  a full `pnpm build` (with the new `/api/[...slug]` route
  appearing in the build output) all pass.
- Live verification of the API 404, the page clamp, and the distinct
  `aria-label`s happens on the next deploy window per the standing
  `AGENTS.md §10` rule.

---

**2026-09-05 — Directory per-severity counts now include advisory-less missions; invalid mission-board URLs canonicalize; CLAIMED tag no longer truncates titles**

The 2026-09-05 production-site QA pass found five bugs across the
home-page directory, the mission board URL parsing, and the mission
card layout. The most impactful (silent undercounting of the
`SpIob/FlowState` and `psf/requests` repo cards' mission totals) is
fixed in ADR 0053; the smaller ones are folded into the same pass.

### Fixed

- **Directory silently dropped dep_update / maintenance /
  license_issue missions from per-severity counts** (ADR 0053,
  `packages/core/src/db/queries.ts:755-805`) — the directory's
  per-severity tally was `INNER JOIN advisories` grouped by
  `advisories.severity`, which excluded every mission with
  `advisory_id = NULL` (all `dep_update`, `maintenance`, and
  `license_issue` rows). `SpIob/FlowState` showed 51 (1 critical +
  17 high + 29 medium + 4 low) on the home card while the per-repo
  page's Impact facet correctly showed 75; `psf/requests` showed 48
  vs 51. Rewrote to `LEFT JOIN` + `COALESCE(advisories.severity,
'unknown')` to mirror the board query's `BOARD_SEVERITY_EXPR`.
  Live-verified against dev Neon: directory totals now match the
  per-repo Impact facet for all six indexed repos.
- **`?sort=easiest` (and other stale aliases) silently disagreed
  with the dropdown** (`app/src/lib/mission-board-query.ts`,
  `app/src/app/missions/page.tsx`, `app/src/app/repo/[owner]/[name]/page.tsx`)
  — `parseSortParam` falls back to `"priority"` on unknown values
  but the URL still carried the bogus `?sort=easiest`, so any
  subsequent chip click re-emitted `easiest` as if it were
  legitimate. Added `isCanonicalMissionBoardQuery()` and a
  page-level redirect to the canonical URL on mismatch, mirroring
  the existing `page > pageCount` canonicalization pattern.
  Pinned by `app/src/lib/mission-board-query.test.ts` (new file,
  16 cases).
- **CLAIMED tag squeezed the mission-card title to ~50% width**
  (`app/src/components/mission-card.tsx:539-566`) — on a typical
  repo mission the title truncated to `Update @tauri…` even at
  desktop widths. Wrapped the CLAIMED tag and the score in one
  right-side flex column so the title's `sm:flex-1` row gets the
  full available width minus one fixed-width cluster instead of
  competing with both siblings for flex space.
- **`Bagong-Enerhiya` (and any other `skipped` repo) appeared
  twice on the home page** — once as a card showing "No manifest
  found" and again in the "1 skipped" disclosure (`app/src/app/page.tsx:60-72`).
  The directory now renders only `complete` repos in the grid;
  skipped ones live in the disclosure, exactly once.

---

**2026-09-05 — CLI B1, B3, B4, B6-B10 fixes from the 2026-09-05 audit**

The 2026-09-05 CLI audit
(`reports/cli-audit-2026-09-05/REPORT.md`) found eight gaps in the
`@deptend/cli` analyze pipeline that the mocked test suite missed
because the mocks didn't match the real-network contract (the same
class of bug the audit series has surfaced across the project; see
AGENTS.md §12, 'Mocks must match the real contract'). This pass
fixes them and pins the contracts with new live-network-aware
unit tests.

### Fixed

- **B1** (`--github-url` missing-value check) and **B3**
  (duplicate-flag detection) — `parseArgs` in `cli/src/index.ts`
  now throws on missing required values (was: silently forwarded
  `undefined`) and on duplicate flags (was: last-write-wins).
  Both are now covered by `cli/src/index.test.ts` (new file).
- **B4** (advisory URL hard-coded to osv.dev) — `cli/src/analyze.ts`
  now routes GHSA-sourced advisories to
  `github.com/advisories/{id}` and OSV-sourced to
  `osv.dev/vulnerability/{id}`, matching the
  `AdvisorySource` enum on the row. The 2026-09-05 audit showed
  every GHSA row's URL was silently wrong.
- **B6** (`GITHUB_TOKEN` warning) — `cli/src/index.ts` now
  prints the same `scripts/ingest.js`-style warning when
  GITHUB_TOKEN is unset, instead of silently rate-limiting at
  60 req/hr.
- **B7** (`--json` default), **B8** (osv_id disambiguation in
  human summary), **B9** (effort_label glyph prefix so
  `trivial`/`low` don't render as visually identical),
  **B10** (TTY + NO_COLOR gating for ANSI) — all in
  `cli/src/output.ts`, pinned by `cli/src/output.test.ts`
  (new file).

---

**2026-09-05 — Replace inline worker pool in `changelog-signals.ts` with `runBounded`**

`prefetchEffortSignals` in `packages/core/src/ingestor/changelog-signals.ts`
had its own bounded-concurrency worker pool (~28 LOC: a closure over a
shared `index` counter plus a `Promise.all` of `worker()` calls).
Same shape as `concurrency.ts:runBounded`, but keyed by `request.key`
rather than input index. Replaced the inline loop with `runBounded` and
a small post-loop that zips results back to keys. The dedup-by-key
preprocessing that ran before the worker pool stays; only the
concurrency primitive is now shared. No behavior change; the existing
`changelog-signals.test.ts` exercises the contract.

---

**2026-09-05 — Remove single-implementation scorer interfaces**

`packages/core/src/scorer/interface.ts` (46 LOC) defined three
contracts (`ImpactScorer`, `EffortScorer`, `EcosystemValueScorer`),
each with exactly one implementation in the same package. In eight
phases no alternate implementation has been written, no test mocks
the interface, and no consumer ever passes the interface type around.
The result-shape interfaces (`ImpactScoreResult`, `EffortScoreResult`,
`EcosystemValueScoreResult`) moved inline to the concrete
`Default*Scorer` files; the three single-implementation contracts are
gone. The composition site in `mission-scorer.ts` keeps a two-line
code comment naming the rule for reintroduction.

---

**2026-09-05 — Inline `clamp` from `scorer/transforms.ts`**

Ponytail rung 6. The helper was a one-line `Math.min(Math.max(...))`
used at four call sites across three scorer files. Deleted
`packages/core/src/scorer/transforms.ts`; the call sites now inline
the expression. No behavior change, no public-API change — `clamp`
was only used inside the scorer.

---

**2026-09-05 — Remove dead code and unused exported types from `@deptend/core`**

Pure deletions and inlinings across the core package. No schema, no
behavior, no contract change for any external caller — the public
function signatures are byte-identical (return types inlined as
structural shapes, intermediate type aliases removed).

### Removed

- `packages/core/src/db/organization-members.ts` (109 LOC) — five
  `*Member` helpers; zero importers. The `organization_members` table
  and its `$inferSelect`/`$inferInsert` types stay.
- `getRepoDirectoryBaseByOrg` and `getReposWithMissionSummary` in
  `queries.ts` (26 LOC) — both documented as backwards-compatible
  shims around `getRepoDirectoryBase`; neither had a current caller
  in `app/`, `cli/`, or `scripts/`. The `/app` cached wrapper of the
  same name in `app/src/lib/queries/missions.ts` is a separate
  function and stays.
- `getRepoDirectoryBaseByOrg` test block in `queries.test.ts`.
- `db/organization-members.js` subpath export in
  `packages/core/package.json`.
- `getSubscription`, `getRepoSubscriptions`, and
  `updateSubscriptionIssueNumber` from
  `packages/core/src/notifications/subscriptions.ts` — zero external
  consumers. `getUserSubscriptions` stays (used internally by
  `queries.ts`).

### Inlined

- `AnyNeonTx` (1 line, `db-types.ts`) — used only by the file-local
  `DbOrTx` definition; the `NeonTransaction<any, any>` reference is
  now inline. `AnyNeonDb` stays (used by both writers).
- Outcome-type unions in `db/missions.ts`, `db/bookmarks.ts`,
  `db/repos.ts`, and `notifications/subscriptions.ts` — all
  function-return-type aliases that no route imported. Functions
  now return inline string-literal unions (same shape, same
  exhaustiveness). The four `Subscribe*` / `WithdrawRepoOutcome`
  unions in `subscriptions.ts` and `repos.ts` were kept as inline
  literal unions on the relevant function/helper signatures.
- `ParsedGithubUrl`, `SubmitRepoParams`, `SubmitRepoResult` in
  `db/repos.ts` — structural shapes used only by `parseGithubUrl` /
  `submitRepo`. Now inline in their function signatures; the test
  file picks them up via `Parameters<typeof submitRepo>[1]`.

### Misc

- `schema.ts:510-511` duplicate `// Enum value types` header banner
  (the comment block on lines 507–509 was the proper banner; the
  stray line was a leftover edit artifact).
- `validation.ts` JSDoc: dropped the sentence claiming
  `missions.ts` re-exports `isValidMissionId` as an alias — the
  alias was removed in the 2026-09-04 pass and the comment never
  caught up. Same fix in `missions.test.ts:75`.

---

**2026-09-05 — Fix stale "lock-file parsing is not implemented" wording**

Three references in `packages/core/src/scorer/mission-scorer.ts` (lines
134–139, 255, 524–528) and one in `cli/src/output.test.ts` (line 51) said
lock-file parsing was still deferred. ADR 0038 is `Accepted` and the
parsers are live. Updated the comments and the user-facing
`confidence_notes` text to point at ADR 0038 and name pnpm as the
remaining gap, not a "deferred" claim. The note text change is the
user-visible part; comments are dev-only.

### Changed

- `mission-scorer.ts` — `inferSemverBump` and `inferPep440Bump` doc comments
  reworded to describe the lock-file path as conditional, not "always
  null until it lands."
- `mission-scorer.ts` — `buildConfidenceNotes` for the `no_lock_file` branch
  reworded the user-facing sentence and the explanatory comment that cited
  "AGENTS.md §11" (which was itself already corrected in the 2026-09-05 doc
  audit). New text: "ADR 0038 covers most formats; pnpm and unparseable
  files are the remaining gaps."
- `cli/src/output.test.ts` — fixture note string updated to match the new
  wording.
- `cli/src/analyze.test.ts` — explanatory comment reworded to drop the
  "no lock-file parsing exists yet" phrasing; the substantive assertions
  are unchanged.

---

**2026-09-05 — Documentation audit + 5 stale-ADR flips (no behavior changes)**

A targeted read-only pass that found five ADRs whose `Status: Proposed`
headers disagreed with the implementation in source and the verification
evidence already in the repo. Per AGENTS.md §10, an ADR flips to Accepted
when live verification has been performed; for each, the evidence was
already on file (a colocated test, a live-Neon block gated on
`DATABASE_URL`, an end-to-end re-ingest report). No code change ships in
this pass; the diff is doc-only.

### Fixed

- **ADR 0033** (`read-path caching`): `reviveDates` placement regression
  was already shipped and the `2026-08-30` perf series
  (`reports/perf/2026-08-30/compare.md`) confirmed `/` and `/missions`
  render with dates. Header now reads `Accepted` with verification
  citations.
- **ADR 0035** (`missions.dependency_id` index): migration
  `0006_add_missions_dependency_id_index.sql` applied; index declared in
  `schema.ts:286`; data-model changelog already records the ship at 0.1.7.
  Header now reads `Accepted`.
- **ADR 0038** (`lock-file parsing`): six per-ecosystem parsers ship
  (`npm-lock-parse.ts`, `yarn-lock-parse.ts`, `poetry-lock-parse.ts`,
  `pipfile-lock-parse.ts`, `pdm-lock-parse.ts`, `go-sum-parse.ts`) with
  colocated tests; `writer.ts:376,393` populates `resolved_version`;
  `mission-scorer.ts:421,468` consumes it. End-to-end live verification:
  `reports/perf/2026-09-04-prod-vs-dev/d1-dev-reingest-verification.md`
  (all 6 status=complete dev repos re-ingested with
  `LIBRARIES_IO_API_KEY`; 128/310 dev missions reached
  `confidence: "medium"`). Header now reads `Accepted`.
- **ADR 0041** (`parallel ecosystem detection`): `detect.ts:1-239` runs
  probes concurrently with `AbortController` plumbing; `detect.test.ts:1-308`
  covers tie-break, abort, and all-fail behavior. Header now reads
  `Accepted`.
- **ADR 0043** (`bulk mission writes`): `scorer/writer.ts:47` and the
  `bulkWriteMissions` / `bulkUpsertMissionScores` private methods; live-DB
  verification block at `writer.test.ts:952-984` (gated on `DATABASE_URL`).
  Header now reads `Accepted`.

### Doc-only

- **AGENTS.md §11** rewritten: lock-file parsing is no longer described as
  "fully deferred project-wide" (it shipped under ADR 0038); the
  `confidence` settled decision now lists ADR 0038 alongside 0029 and 0032
  and removes the "high requires lock-file parsing to land" caveat. The
  MAX_REPOS "all four" line is corrected to "both code fallbacks" (the
  two hardcoded `"150"` literals in `app/src/app/api/repos/route.ts:138`
  and `app/src/app/page.tsx:21-22`; the env-var sources are
  `Vercel env` and `.env.local`, and `scripts/ingest.js` deliberately
  bypasses the cap for `--repo-url` per ADR 0037, so it is not a third
  hardcoded fallback).
- **Reports em-dash sweep, partial**: 4 specific instances in
  `reports/cli-audit-2026-09-05/REPORT.md` and
  `reports/perf/2026-09-04-prod-vs-dev/{score-divergence-root-cause,
d1-dev-reingest-verification}.md` replaced per the AI-writing audit
  pass. The full corpus (~50 files, ~400 em dashes) is out of scope for a
  docs-only PR; flag a follow-up if the cleanup should be extended
  repo-wide.

---

**2026-09-05 — UI complexity reduction (no behavior changes)**

Mechanical refactor of `/app`'s UI and mutating API routes. The user-facing
behavior is unchanged; the verification gate (§6) is the only signal that
this happened. Per the no-ADR convention for refactors that don't
introduce new decisions.

### Changed

- **Mutating route preamble extracted to `app/src/lib/route-gate.ts`.**
  The 9 `[id]`-keyed mutating routes (4 mission + 5 repo) each opened
  with the same 25-line origin / session / rate-limit / UUID gate. Now
  they all call `gateRequest({...})` and continue from the returned
  `{ id, login }` pair. The four checks are the same as the test
  harness's `runSharedTests()` so the production contract and the test
  contract are derived from the same code path.
- **`<PageHeader>` component extracted.** The four public pages
  (`/`, `/missions`, `/repo/[owner]/[name]`, `/org/[org]`) each rendered
  the same `border-border flex flex-col gap-5 border-b pb-6` shell
  around a brand on the left and indexed-count + AuthStatus on the
  right. Now they pass `left` / `right` / `children` to a single
  component. Precedent: `BrandMark` was extracted the same way.
- **`MissionActions` mode switch.** The four `if (status === ...)`
  branches are now a single exhaustive `switch (mode)` on a 6-state
  discriminated union (`open-claimable`, `open-signed-out`,
  `claimed-by-me`, `claimed-by-other`, `dismissed-by-me`,
  `dismissed-signed-out`). Matches the §7 "exhaustive switches, no
  silent defaults" rule that already governs `WithdrawRepoOutcome` and
  `statusToOutcome()`.
- **`MissionScoreDetails` sub-component.** The 110-line "Why this
  score?" disclosure in `mission-card.tsx` is now its own sub-component
  in the same file. The three "Impact / Ecosystem value / Effort"
  input columns share a `<ScoreInputsList>` helper. The 15-line inline
  confidence-notes className ternary is replaced by named constants.
- **`FilterRow` helper in `paginated-mission-board.tsx`.** The four
  filter rows (Severity / Ecosystem / Effort / MissionType) that were
  near-identical 17-line blocks are now 4 lines of JSX each. The
  per-axis `toggledSet` + `navigate(buildHref({...}))` closure lives at
  the call site; the row owns the label + chip array.
- **`submit-repo-form.tsx` uses the shared `extractErrorMessage`** for
  the error path and a small `successMessage` helper for the success
  path. The previous local `extractMessage` conflated the two
  response shapes (`{ error }` for errors, `{ message }` for success).

### Verified

- `pnpm typecheck` (all workspaces, including `tsconfig.eslint.json`
  passes for `packages/core` and `cli`)
- `pnpm test` (162 tests pass, including all 9 mutating route suites
  and the `route-test-setup.ts` shared gates)
- `pnpm build` (clean `app/.next` + `packages/core/dist`)
- `pnpm lint --max-warnings 0`
- `pnpm format:check`

---

Two production observability / data-shape fixes from the 5-round perf
test series on 2026-08-30. See `reports/perf/2026-08-30/compare.md` for
the lab data. Per ADRs 0047 (post-deploy live verification) and 0052.

### Fixed

- **`/org/[org]` was a 404 in production for every known org.** The
  `organizations` table was empty, and `repos.org_id` was `NULL` for
  all 4 known repos. The `scripts/backfill-orgs.mjs` script (ADR 0047)
  had never actually been run against production, so the per-org
  directory page (which calls `notFound()` when `getOrganizationByLogin`
  returns `null`) served a 404 body for `/org/SpIob` and `/org/psf`. The
  same diagnostic found a separate bug in the backfill itself: the
  script reads `process.env.DATABASE_URL` (pooled PgBouncer) but
  needs the unpooled `DATABASE_URL_UNPOOLED` to see the data it is
  supposed to update; the documented usage was a silent no-op. The
  2026-08-30 run used `DATABASE_URL=$DATABASE_URL_UNPOOLED` and
  populated 2 org rows (SpIob, psf) and linked 4 repos. The env-var
  bug is a separate follow-up commit. Verification: every
  `/org/SpIob` and `/org/psf` request now renders the directory
  (Lighthouse perf 100/100 cold + warm; 3 and 1 repo cards respectively).

### Added

- `Server-Timing: total;dur=<ms>` response header on every non-asset
  request, set in `app/src/middleware.ts`. Surfaces the
  middleware-phase wall-clock cost on every page; the cache-hit vs
  cache-miss gap remains invisible at the response level (a follow-up
  ADR is flagged in 0052 for per-segment timing if the operational
  need arises). AGENTS.md §12 gains a one-line note that any new
  expensive sync work in middleware is now visible in the header.
- `docs/adr/0052-server-timing.md` — ADR for the header.

---

## [Unreleased]

**UI audit fixes — board interaction, top-level 404, low-confidence color, mission disambiguation (2026-08-30)**

Four findings from a 2026-08-30 anonymous UI audit, fixed in one pass.
Per ADRs 0048–0051.

### Fixed

- **Top-level 404 pages render blank.** A mistyped URL (e.g.
  `/totally-not-a-real-page`, `/x`) returned HTTP 404 with a body
  containing only the RSC payload — no `<main>`, no `<h1>`, no
  visible content, empty tab title. Caused by Next 15.5's behavior
  for routes that don't match any file under `app/src/app/`. The
  existing `app/src/app/not-found.tsx` is correct; it just wasn't
  being reached. Fixed by adding `app/src/app/[...slug]/page.tsx`,
  a one-line catch-all that calls `notFound()`, so every
  unrecognized URL routes through the same styled 404 page with
  "Browse repos" / "All missions" CTAs. ADR 0048.

- **Mission board filter interactions stalled on rapid clicks.**
  `useTransition` + `router.replace` would queue a second
  navigation behind the first, and the queue wouldn't clear until
  the Vercel free-tier Neon round-trip (~20s) finished. The "Updating…"
  indicator would stay on indefinitely, the URL wouldn't change.
  Fixed in `app/src/components/paginated-mission-board.tsx:155-211`
  by replacing the transition wrapper with imperative `router.replace`
  and an `inFlight` counter that the "fresh missions array arrived"
  check decrements on each settled server response. Same UX, same
  indicator, no more queueing. ADR 0049.

- **Low-confidence "Why this score?" header reuses the
  `severity-high` red.** On the mission card, the "Why low
  confidence" notes header was `text-severity-high font-semibold`
  (red bold), the same color as the `severity-critical` bar. A
  user scanning the board could read a low-confidence header on a
  critical-severity card as "the severity is critical, the score
  is just low" — same hue, two different signals. Fixed in
  `app/src/components/mission-card.tsx:428-431` by using the
  unused `text-ink-muted` style with a small `border-l-2
border-severity-high` accent. Same red cue at the eye-line,
  different foreground (no longer claims to be severity). ADR 0050.

- **Multiple same-severity-same-package advisories produce
  identical card summaries.** On `/missions?severity=critical`,
  7 of 10 cards had title "Update golang.org/x/crypto to fix a
  critical vulnerability" + same `Fix: 0.52.0`; the user had to
  expand the card to read the OSV ID in the Source section.
  Fixed in `app/src/components/mission-card.tsx:276-281` by
  appending the short OSV prefix (e.g. "(GHSA-x527)") to the
  card title when the title and fix version alone wouldn't
  disambiguate. The full OSV ID is still in the Source line in
  the body; the title gets just enough to tell rows apart at a
  glance. ADR 0051.

### Added

- `app/src/app/[...slug]/page.tsx` — top-level catch-all that
  forces the not-found boundary to render for any URL Next
  doesn't recognize. Two lines of executable code; full
  rationale in the JSDoc and ADR 0048.
- `docs/adr/0048-catch-all-not-found.md` — ADR for the 404 fix.
- `docs/adr/0049-imperative-router-replace.md` — ADR for the
  inFlight counter pattern.
- `docs/adr/0050-low-confidence-color.md` — ADR for the color
  decoupling.
- `docs/adr/0051-osv-id-in-title.md` — ADR for the title
  disambiguation.

---

**Ingest cron regression fix + colocated test (2026-08-30)**

The scheduled ingest run at 09:40 UTC (workflow run 33304652258) failed
with `TypeError: Assignment to constant variable` at `scripts/ingest.js:293`
when re-ingesting the stale `psf/requests` repo. The same commit's own
"node --check" verification missed the bug because it's a runtime error,
not a parse error.

### Fixed

- **Ingest cron failed on every stale-complete repo.** The
  c32878f "SyntaxError bugfix" replaced a parse-time
  `const ghMeta = ghMeta.value` (which `node --check` would have
  caught) with a plain reassignment of the same name, but the outer
  `const [ghMeta, orgResult] = await Promise.allSettled([...])`
  destructure on the line above was never updated. The reassignment
  now throws at runtime, which is why the previous SyntaxError fix
  shipped green on typecheck/test/build/lint but red on the first
  stale-complete cron pick. Fixed by binding the allSettled tuple to
  `ghMetaResult` and unwrapping `.value` into a fresh `const ghMeta`
  on the next line. 2 lines of executable code; ~6 lines of comment
  trim. `scripts/ingest.js:251` also gains an `export` keyword (so
  the new test can call `ingestRepo` directly), and the `main()`
  call at the bottom is gated on `import.meta.url` so a test
  import doesn't kick off a real cron run. Live verification: a
  follow-up `workflow_dispatch` against `psf/requests` on the
  deployed site (per AGENTS.md §6's meta-lesson that mocks don't
  match real contracts).

### Added

- `scripts/ingest.test.js` — colocated regression test (1 test,
  runs in `pnpm --filter scripts test`). The test spies on
  `console.log` and asserts the bug-specific log line
  (`Ingestion failed: Assignment to constant variable`) never
  appears; this is the only assertion shape that catches the
  regression, because `ingestRepo`'s outer try/catch swallows
  the TypeError and `return false`s. With the fix in place the
  test passes; reverting the 2-line fix on the script makes the
  test fail with the exact log line. Empirical confirmation
  (verified locally on 2026-08-30).
- `scripts/vitest.config.mjs` — minimal vitest config for the new
  `scripts/` workspace member. File extension is `.mjs` (not `.ts`)
  on purpose: the project's ESLint config typed-lints every `.ts`
  file with a `parserOptions.project` entry, and `scripts/` has no
  tsconfig, so a `.ts` config would fail lint. `.mjs` sits inside
  the existing `scripts/**/*.{js,mjs}` block of `eslint.config.mjs`.
- `scripts/package.json` — gains a `test` script (the file already
  existed with just `{"type":"module"}`). Added to the pnpm
  workspace via `pnpm-workspace.yaml` so `pnpm -r test` picks it
  up; one new vitest as a devDep (already in the root's
  transitive resolution, now per-workspace for the new
  `scripts/` package).

### Tests

- `pnpm -r test` is green: 953 tests passing across 56 test files
  (was 952 / 55; +1 regression test, +1 test file).
- `pnpm typecheck`, `pnpm build`, `pnpm lint --max-warnings 0`,
  `pnpm format:check` all green.

---

**Per-org directory page + per-repo truncation fix (2026-08-29)**

Two UI-test findings fixed in one pass: the `/org/[org]` route was
serving a permanent loading skeleton (the `organizations` table was
empty in production from day one — every repo's `org_id` was NULL
because the ingestion pipeline never fetched GitHub-side org metadata);
and the per-repo page was silently dropping missions at 50
(BOARD_PAGE_SIZE) without showing a range line. Per ADR 0047.

### Fixed

- **Per-repo page truncation.** `app/src/app/repo/[owner]/[name]/page.tsx:97`
  now passes a non-default `limit: 1000` to `getRepoBoardPage`; the
  per-repo page suppresses pagination so the result is rendered whole.
  `app/src/lib/queries/missions.ts:133-148` threads the `options`
  parameter through. The per-repo JSDoc on `getRepoBoardPage` notes
  that the per-repo caller passes its own limit. ADR 0031's `/missions`
  pagination is unaffected. Two repos in the dev DB were affected:
  `SpIob/deptend-go-test-fixture` (55 missions, 5 dropped → fixed) and
  `psf/requests` (51, 1 dropped → fixed). Same bug on `deptend.vercel.app`.

- **`/org/[org]` route rendering.** The `organizations` table is now
  populated by the ingestion pipeline (every newly-ingested repo
  upserts its owner profile via `lookupGitHubOwnerMeta` in parallel
  with the existing `fetchGitHubRepoMeta` call). The writer's
  `WriteIngestionInput` gains an optional `org` field; the org-upsert
  step is a no-op when callers don't pass it. A one-time
  `scripts/backfill-orgs.mjs` walks every existing repo with
  `org_id IS NULL` and populates them. The org page is unchanged — it
  just starts rendering data once the schema is populated.

### Added

- `packages/core/src/ingestor/github-org-meta.ts` —
  `lookupGitHubOwnerMeta(login, token, options?)`. `GET /orgs/{login}`
  with a `GET /users/{login}` fallback for personal accounts. Same
  rate-limit / typed-error / fetch-retry story as `fetchGitHubRepoMeta`.
- `scripts/backfill-orgs.mjs` — one-time backfill script. Idempotent.
- `docs/adr/0047-populate-organizations.md` — ADR with full context and
  the implementation walkthrough.

### Tests

- `packages/core/src/ingestor/github-org-meta.test.ts` — 8 new tests
  covering the org / user fallthrough, both 404s, rate-limit
  classification, Authorization header, URL-encoding, and 5xx
  propagation.
- `packages/core/src/ingestor/writer.test.ts` — 2 new tests in a
  new "write — org step (ADR 0047)" describe block, covering
  `input.org` provided (upsert + set orgId) and not provided (no-op).

### Pre-existing test/lint rot in the WIP (NOT touched by this change)

- `pnpm test` is green: 952 tests passing across 55 test files.
- `pnpm typecheck` is green: 0 errors.
- `pnpm lint` has 3 pre-existing errors in `packages/core/src/ingestor/writer.ts:74,364`
  and `cli/src/build-rows.ts:68` — the `NpmRegistryFetchResult | PyPIRegistryFetchResult`
  union is now flagged as a "duplicate type constituent" by the
  `no-duplicate-type-constituents` rule in the lockfile-bumped
  `typescript-eslint`. Both `NpmRegistryFetchResult` and `PyPIRegistryFetchResult`
  are aliases of the same `RegistryFetchResult` interface, so the
  union is structurally redundant. The WIP's call site already comments
  on this. Per AGENTS.md §0, this is a decision point — picking
  whether to consolidate the type aliases into one shared export —
  not fixed in this pass.

---

**Mission board perf pass (2026-08-29)**

Two independent changes that target the board's two highest-cost shared
reads. The mission board itself (per-row `priority` ORDER BY) and the
header-chrome on `/` and `/missions` (`indexed` / `total` / `skipped`
counts) are the only reads a cold cache miss is forced to do on every
request that ADR 0033 doesn't serve from `unstable_cache`. Tier 1 from
the standing perf review. No public-API change; the new migration adds
one index.

### Added

- `idx_mission_scores_composite_tier` — a btree on the
  `FLOOR(composite_score / 0.5) DESC` expression that mirrors
  `scorer/ranking.ts:compositeTier()` and the board's `BOARD_TIER_EXPR`
  in `queries.ts`. Lets the planner replace the board's full-sort step
