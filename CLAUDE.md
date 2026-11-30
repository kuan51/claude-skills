# claude-skills

A Claude Code plugin marketplace. Each plugin is self-contained under `plugins/<name>/` with its own
`.claude-plugin/plugin.json`, and is registered in the root `.claude-plugin/marketplace.json`.

## Versioning: `plugin.json` is the source of truth

A plugin's version is defined in **two** files that must always agree:

| File | Field | Role |
|---|---|---|
| `plugins/<name>/.claude-plugin/plugin.json` | `version` | **Source of truth.** The installer keys updates off it and installs to `~/.claude/plugins/cache/<marketplace>/<plugin>/<version>/`. |
| `.claude-plugin/marketplace.json` | the plugin's `version` | What the marketplace advertises. Must mirror `plugin.json`. |

**Whenever you change `plugin.json`'s `version` or `description`, change the matching `marketplace.json`
entry in the same commit.** `marketplace.json`'s copy of the description is what users read when
browsing the marketplace, so a plugin whose scope has changed needs both updated, plus its bullet in
the root `README.md`.

This is not hypothetical. `ciso` added a whole second certification while `marketplace.json` still
advertised it as *"starting with HITRUST CSF e1"* at `0.1.0`. The plugin's own `plugin.json` had been
updated and the marketplace entry had not. Only the check below catches that.

Run this before finishing any change that touches a plugin's manifest:

```bash
node --test "test/*.test.js"
```

The fabflows-tickets ticket and PR flows also have an offline bats suite: `bats plugins/fabflows-tickets/test/pm`.

`test/marketplace-consistency.test.js` fails if the two manifests disagree on version or name, if a
registered plugin's `source` path doesn't exist, if a plugin under `plugins/` isn't registered, if
a plugin description is over 499 characters (Claude desktop and claude.ai refuse over 500), or if
a plugin's `dependencies` entry names an unregistered plugin, has no `version`, or has a caret
range its dependency's current version does not satisfy (only caret ranges are understood).
`test/cross-plugin-skills.test.js` fails if a fabflows skill names a `fabflows-tickets:<skill>`
that does not exist. CI runs both on every pull request.

## When to bump

Semver, judged by what a consumer experiences, not by diff size:

- **Patch** (`0.1.0` → `0.1.1`): wording fixes, corrected data within an existing control set, a bug
  fix in a script with no contract change.
- **Minor** (`0.1.0` → `0.2.0`): a new skill, a new certification module, a new file the plugin
  writes into a consuming project, or a new field consumers can rely on. Additive, doesn't invalidate
  existing local state.
- **Major** (`0.2.0` → `1.0.0`): a change that breaks an existing install, such as renamed or removed
  skills, a state-file schema change needing migration, or removing output a user's workflow depends on.

Bump once per release-worthy change. A stack of commits landing as one PR gets
one bump.

Consequences worth remembering when you bump:

- **Version determines the install path.** A bump installs alongside the old copy rather than
  replacing it. That makes an upgrade cheap to reverse, and it means testing an unreleased version
  locally is non-destructive.
- **State a plugin wrote into a consuming project persists after the bump.** `ciso` stores per-project data
  in a gitignored `docs/ciso/`; if a change reshapes that data, include the reconciliation path with it
  (see `plugins/ciso/skills/hitrust/lib/versioning/`) rather than assuming a fresh install.

## Testing a plugin change before merging

Unit tests exercise scripts. They do not prove a skill works when *consumed*. To test the real thing,
install the plugin from your branch:

```bash
git -C ~/.claude/plugins/marketplaces/claude-skills fetch origin <branch>:<branch>
git -C ~/.claude/plugins/marketplaces/claude-skills checkout <branch>
cp -r ~/.claude/plugins/marketplaces/claude-skills/plugins/<name>/. \
      ~/.claude/plugins/cache/claude-skills/<name>/<version>/
```

then add a matching entry to `~/.claude/plugins/installed_plugins.json`. With the fabflows guard
active, Claude can run the two `git -C` lines but not the `cp` or the `installed_plugins.json`
edit: those write into the live plugin cache, which the guard protects on purpose, so the user runs
them. **Skills are loaded into the
session at startup**, so a newly installed skill is not invocable until a new session begins. Plan
for a restart rather than assuming a mid-session rescan. Revert by deleting the version directory,
dropping its `installed_plugins.json` entry, and checking the marketplace clone back to `master`.

## Maintaining documentation with docs-warden

`docs/` follows the docs-warden layout (`docs/CONVENTIONS.md` for current state,
`docs/GLOSSARY.md`, `docs/SECURITY.md`,
`docs/specs/` for fabflows design records; when `.claude/fabflows.json` names a tracker, the
spec lives in the linked ticket instead (kept by the `fabflows-tickets` plugin), and the approval fingerprint plus each commit's `Spec:`
trailer replace the "never overwritten" guarantee). `.docs-warden.yml` at the root drives it. The
`docs-warden` plugin in this repo is also the installed tool: invoke the `docs-warden:docs-warden`
skill and it picks the mode, or run its scripts directly from the installed plugin, never from a
copy in this repo. CI is the one exception, described below:

```bash
W=~/.claude/plugins/cache/claude-skills/docs-warden/<version>/skills/docs-warden/scripts
python $W/audit.py .                 # scorecard; every fail or warn is offered as a fix, never applied silently
python $W/freshness.py .             # documents past review_by or older than the code they cite
```

Rules that bite here:

- **Every PR updates the affected documents or says why not.** After a code change, grep `docs/`
  and the plugin READMEs for the paths and symbols you touched (`maintain` mode), propose the
  specific edits, then re-run `audit.py`.
- **A decision's reason goes in the linked ticket's Decisions section** (through
  `fabflows-tickets:ticket`, which re-approves the spec). With no linked ticket, it goes beside
  the rule it explains, in the README or `docs/` file that states the rule, or in the PR
  description when it is smaller than that.
- **Generated files are never hand-edited:** `docs/architecture/domain-model.md` (see the table in `docs/CONVENTIONS.md`).
- **This repo keeps no run log file.** An action git cannot see, such as a command run against
  a live system or a skipped check, goes in the linked ticket as a `PLANNED:` comment and then a
  `CONFIRMED:`, `FAILED:` or `SKIPPED:` comment, per `fabflows-tickets:ticket`; with no linked
  ticket, in the PR description. Durable conclusions go beside the rule they explain or in a spec.
- **CI runs markdownlint, Vale and `audit.py` on every pull request and push to master**
  (`.github/workflows/docs.yml`), from the checkout's own copy of the scripts, so a PR is
  checked by its own version of docs-warden. Vale lints only the Markdown files the PR changes, as pre-commit does.
  lychee is not in CI: it runs from the pre-commit hook, or from `audit.py` when it is on PATH.
  `freshness.py` still runs only by hand. CI also runs the self-test of
  `plugins/fabflows/evals/prose/vale-warn-gate.sh`, and the self-test of the `Prompting` style
  (`test_prompting_style.sh`). A last step prints every `Prompting` suggestion in the fabflows
  agents and skills and the fabflows-tickets skills, and never fails the job.
- **CI runs every plugin's Node tests** (`.github/workflows/tests.yml`, Node 24): every
  `*.test.js` under `plugins/` outside `evals/fixtures/`, plus `test/*.test.js`. A new test
  file runs with no workflow edit. It checks out full history, because the fabflows eval-harness
  tests check out the benchmark's pinned commit. The bats suite and `test_scripts.py` do not run in CI.
