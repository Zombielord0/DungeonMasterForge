# Dungeon Master Forge — ChatGPT development instructions

**Owner decision: November 28, 2026.** This file is the operating guide for ChatGPT and ChatGPT Work sessions on this repository. Read it before implementing changes, then inspect the current PR and relevant code. Use CLAUDE.md for architecture and feature references only where helpful; its Claude-specific review-agent requirements do not apply to ChatGPT. Preserve CLAUDE.md and .claude/ configuration unchanged unless the owner explicitly asks otherwise.

## Repository and workflow

- Repository: Zombielord0/DungeonMasterForge. Existing frontend is HTML/CSS and modular JavaScript, built with esbuild; backend is Netlify Functions and PostgreSQL. Extend the existing application rather than changing frameworks.
- Work on the latest open development PR. At this checkpoint it is PR #30, branch feature/lair-boss-encounters, targeting main. Refresh the head and diff before editing. Do not create another PR while this one is active.
- Never push to main, merge, or deploy to production without explicit owner approval in the current chat. Preview builds consume Netlify credits; push coherent batches rather than every small edit. Test in the preview or local isolated data, not production.
- Preserve concurrent changes, user data, homebrew, permissions, encounter behavior, offline support, and saved-character compatibility. Never force-push.
- Add a unique player-facing NEWS entry in src/app/18-news.js when shipping user-visible behavior changes. Owner uses Windows; provide PowerShell-compatible commands.

## Serial cumulative regression gate (owner decision: November 30, 2026)

Before any push to the active PR that triggers the cumulative Checks workflow, inspect all recent PR Checks runs, not only the current head. If any run is queued, pending, waiting or in progress, do not update the branch, rerun jobs or dispatch another cumulative check. Continue isolated review, targeted local tests or prepare an unpublished candidate; publish one coherent corrective batch only once the previous run has completed. Recheck the branch and workflow state immediately before a non-forced push. Treat unavailable status as a blocker. Never cancel an active run to make room for a new one. Coordinate this gate across all development sessions and regression automation. A failed completed run allows a corrective batch; passing results are still required for certification. GitHub workflow concurrency must not cancel in-progress checks.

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
