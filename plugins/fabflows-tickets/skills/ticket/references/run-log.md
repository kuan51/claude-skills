# Run log

An action git cannot see (a deploy, a data migration, a credential rotation, a script run
against a live system, a skipped check) is logged as comments on the linked ticket, with the
Comment tool from the tool table in `SKILL.md`. Code and documentation edits are not: the
commit and the PR already record them. With no linked ticket, the same lines go in the pull
request description.

- Before the action, post one comment starting `PLANNED:`: what you will run and what you
  expect.
- After it, post one comment starting `CONFIRMED:`, `FAILED:` or `SKIPPED:`. CONFIRMED and
  FAILED name the exact command or check in backticks, so anyone can re-run it. SKIPPED
  says why the check did not run; a silent gap is worse than an admitted one.

```text
PLANNED: rotate the hub service account credential with `az ad app credential reset --id <app-id>`; expect the 15:00 UTC health check to stay green.
CONFIRMED: rotated 14:41 UTC. Verified with `curl -sf https://hub.internal/healthz` -> 200.
```

Standing permission covers these comments on a confirmed link. On any other ticket, ask the
user first, per Permission in `SKILL.md`.

Spec text, status and progress notes still never go in comments. No secrets or PHI in a
comment: name the credential, never its value, and use synthetic identifiers.
