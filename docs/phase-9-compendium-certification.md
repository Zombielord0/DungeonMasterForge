# Phase 9 — Compendium certification

Status: STARTED, not certified. Existing PR #30 only; no production approval. Preserve CHATGPT.md and CLAUDE.md. This is a private metadata-only dry-run; it does not change the build, import, catalog, or database.

## Historical reconciliation checkpoint
All_Category_Validation(1).json, November 27: 5,047 compendium master records + 2,196 monster master records = 7,243 tracked entries. 705 new candidates appended; 432 exact name/source/edition candidate matches; zero release approvals. These are archival counts, not a live catalog inventory or evidence of playability. Confirm the latest complete archive and separate Warcraft manifest before freezing a new baseline. Do not sum overlapping master categories or silently omit blocked records.

## Audit scaffold
Run `node tools/compendium-certification.mjs --self-test` with Node 22.
Run `node tools/compendium-certification.mjs C:\\private\\normalized-certification.json` locally. Exit 0 = all tracked entries structurally meet the scaffold's gates; 1 = blocked; 2 = invalid input. CLI only prints aggregate counts. Never commit private snapshots, IDs, rule text, or evidence reports; never run real private data in public CI. Synthetic fixtures are safe.

The normalized JSON input is version 1 with catalogCommit (exact 40-character Git SHA), expectedMasterCount, master, ledger and catalog arrays. Each row has stableId, kind, name, source, printing and edition ("2014" or "2024"). Ledger adds disposition (approved/blocked/missing/excluded), blocker for nonapproved rows, sourceVerified, sourceLocator, descriptionComplete, mechanics (array of rule/status/evidence; status verified or not-applicable), distributionCleared, licenseEvidence, dependencies (stable ID array), runtimeVerified, testCommit and testEvidence. Catalog adds homebrew, playable and aliases. Populate metadata from actual evidence, not guesses. The CLI does not assert authenticity of evidence.

## Remaining acceptance work
- Obtain complete private master/manifest and confirm checksums; include separate supplemental records and reconcile all counts.
- Write deterministic adapters for the real archive and emitted catalog, exact source/printing and edition-aware IDs, aliases, and source filters. Resolve alternate category labels and shared-edition records without collapsing printings. Distinguish independently approved built-in content from recovery candidates via explicit ledger rows.
- Verify each description, applicable mechanics, exceptions, provenance, licensing, dependency and exact-commit runtime evidence. Record missing, blocked and intentionally excluded entries with reasons; never mark these playable.
- Expand collision checks for app-specific homebrew IDs and the actual alias resolver. Test source-removal semantics using the emitted catalog and gameplay rules.
- Establish automated CI for synthetic fixtures and full cumulative regression, verify exact Netlify preview; no private content in CI.
- Implement deterministic approved-only import preview and transactional rollback in the existing recovery boundary. No production writes in Phase 9 preparation.
- Final sign-off after preceding phases and approved scope are reconciled; require explicit owner approval before merge/deployment.

Initial scaffold self-review executed 12 synthetic function assertions in the connector JavaScript runtime; Node CLI, live data, GitHub Actions and Netlify are not yet verified for this batch. Existing recovery boundary is tools/recovered-content.mjs. This audit is intentionally separate and cannot promote content.

## Dependency verification

An approved record counts as playable-verified only after all of its exact, same-edition dependencies qualify against the same catalog commit. A prerequisite with stale runtime evidence, a missing or invalid record, or a dependency cycle blocks the affected chain. An unrelated qualified record can still count as playable-verified while the overall gate is blocked. The report marks unresolved links in memory. The CLI continues to print aggregate results only.

The standard Node test suite now exercises a valid diamond, stale runtime evidence propagating through multiple levels, a cycle with both downstream and unrelated records, and a self-dependency. These fixtures contain synthetic metadata. The private master reconciliation, live catalog normalization, source evidence, distribution clearance, and import preview remain necessary before any content can be certified.
