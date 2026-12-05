# Dungeon Master Forge — ChatGPT development instructions

**Owner decision: November 28, 2026.** This file is the operating guide for ChatGPT and ChatGPT Work sessions on this repository. Read it before implementing changes, then inspect the current PR and relevant code. Use CLAUDE.md for architecture and feature references only where helpful; its Claude-specific review-agent requirements do not apply to ChatGPT. Preserve CLAUDE.md and .claude/ configuration unchanged unless the owner explicitly asks otherwise.

## Repository and workflow

- Repository: Zombielord0/DungeonMasterForge. Existing frontend is HTML/CSS and modular JavaScript, built with esbuild; backend is Netlify Functions and PostgreSQL. Extend the existing application rather than changing frameworks.
- Work on the latest open development PR. At this checkpoint it is PR #30, branch feature/lair-boss-encounters, targeting main. Refresh the head and diff before editing. Do not create another PR while this one is active.
- Never push to main, merge, or deploy to production without explicit owner approval in the current chat. Preview builds consume Netlify credits; push coherent batches rather than every small edit. Test in the preview or local isolated data, not production.
- Preserve concurrent changes, user data, homebrew, permissions, encounter behavior, offline support, and saved-character compatibility. Never force-push.
- Add a unique player-facing NEWS entry in src/app/18-news.js when shipping user-visible behavior changes. Owner uses Windows; provide PowerShell-compatible commands.

## Owner-approved development strategy v2 (December 4, 2026)

This owner-approved strategy supersedes the older repository-wide single-flight instruction below and in historical handoff entries, but preserves the exact-head release gate. See GitHub issue #34 comment 7422996970 for the full policy. Keep one writer per existing PR branch and assign owners for shared files/dependencies. Continue source review, implementation, focused positive/negative testing, builds, unit tests and unpublished staging while other branches validate; group related work into coherent batches.

Before publishing to an existing PR branch (RG-01), verify its exact head and owner, all current and earlier runs on that branch are terminal, no unresolved shared-file/dependency conflicts exist, and runner/preview capacity is available. Missing, pending, unknown or failed status blocks normal publication on that branch; a terminal failure permits an owning corrective batch. Independent existing PRs may validate concurrently only when changed-file/dependency review establishes isolation. Serialize shared code, schemas, migrations, workflows, common build assets and ambiguous overlap. Never cancel active runs, bypass tests, force-push or create a verification-only PR.

Initial capacity is at most two concurrent repository runner jobs (both shards of a full run count) and three Netlify builds. A two-shard full run consumes both runner slots; do not start another full run until capacity frees. Keep the single-runner fallback until the approved two-runner trial is fully validated; preserve every test, exactly-once shard coverage, fail-closed aggregation, retries and existing required-check semantics. The 5–9 minute target is a hypothesis. If capacity or status is unclear, keep affected publication read-only.

Every app-changing preview batch still requires full exact-SHA cumulative checks and its matching preview. A no-app-change preview cancellation is not an exact-head preview; document the diff and last matching app artifact. Do not publish more changes to the same PR branch until its gate clears. RG-02 release requires passing full exact-SHA cumulative regression, matching preview, source/runtime acceptance and no critical security, data-integrity, licensing or unresolved regression issues. The 90% score is review eligibility only. Main merge and production deployment still require explicit owner approval.

After meaningful batches, update issue #34 and the roadmap with owner/workstream, base/head, changed paths, focused and cumulative results, run and preview URLs, test phase/count/timing/retries, blocked/ready queue and next task. Preserve the fixed 100 acceptance gates and dedicated progress comment #7420610463; activity alone earns no gate credit. Keep historical entries intact while applying this current policy. Coordinate with branch owners before changing shared files and include policy revisions in the next coordinated publication, not as a docs-only push.

## ChatGPT quality gates

1. Self-review the actual changes before pushing: correctness, edition and printing identity, dependencies, persistence, migration, edge cases, and regressions. For security-sensitive changes, inspect authorization, injection, exposure, storage, and failure paths. Do not label self-review independent review.
2. Independent reviewer agents are optional. Their unavailability does not block work.
3. Prefer local syntax checks, targeted regressions, npm test, npm run build, and npm run test:all. When local checkout or execution is unavailable, perform available static checks, document the limitation, then push the self-reviewed batch to the existing PR for GitHub Actions testing.
4. Verify CI results and the matching Netlify preview for the exact commit. Pending or failing tests block certification and production, not corrective PR commits. Report retries, failures, missing checks, and reviewer limitations accurately. Never claim unrun tests passed.
5. Record each batch in the PR: parent/new SHA, changed files and behavior, source provenance, test evidence, preview status, remaining work. Do not mark a trait or phase complete solely because a build succeeds or an assertion exists.

## Content acceptance

Support both 2014 and 2024 editions and separate same-name printings with stable source-aware IDs. Require complete, source-supported descriptions in permitted wording and applicable mechanics: level gates, choices, prerequisites, modifiers, targets, actions, durations, costs, recharge, dependencies, and exceptions. Verify search, selection, generation, progression, saved sheets, imports, source removal, and rest behavior. Explicitly identify tabletop adjudication and gaps. Preserve existing homebrew and independent spell grants. Do not publish private rulebooks, raw extraction archives, credentials, or uncleared material.

## Resume point

Phase 3 (species, subraces and lineages) is active. Phases 1 and 2 have implementation but certification remains open. Read docs/phase-3-trait-checklist.json at the actual PR head for current counts; source review, runtime evidence and distribution clearance are distinct. The November 28 handoff baseline was 396 traits, 135 partial browser coverage, 261 pending runtime verification; the subsequent core-species batch added source review for 31 pending entries without changing runtime coverage. Treat these as historical counts, not a substitute for live checks.

Start with outstanding core 2014/2024 traits and then exact supplemental printings. Verify source rules, individual mechanics, and normal application workflows. Review imports and level changes as separate paths. Keep all later roadmap phases open until their gates are met.

Read the latest ChatGPT Library work handoff for resources and remaining tasks. WORK_HANDOFF_README.md provides historical project background; live repository state and current owner instructions take precedence. For targeted tests use npm run test:character-reference and relevant import/cast/sheet suites, then full regression. Node 22 and Playwright/Chromium are used by CI. If access is incomplete, document precisely what is blocked and continue safely with verifiable work.
