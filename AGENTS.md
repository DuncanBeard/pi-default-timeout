# AGENTS.md

This repo is a pi extension that gives pi's `bash` and `powershell` tool calls a default timeout when the model doesn't pass one. The source lives at [`DuncanBeard/pi-default-timeout`](https://github.com/DuncanBeard/pi-default-timeout). It is not published to npm yet; it installs with `pi install git:github.com/DuncanBeard/pi-default-timeout`.

## Layout

- `extensions/default-timeout.ts` is the pi entry point: a `tool_call` handler that fills in `timeout`, a `before_agent_start` handler that adds the guideline bullet, and a `session_start` warning for an invalid `defaultShellTimeout`.
- `test/e2e.test.mjs` runs real `pi --mode json` against a scripted faux model (`test/faux-provider.ts`). `test/observer.ts` reports the `timeout` each tool call ends up with.
- `README.md` holds the user docs and `CHANGELOG.md` the release notes, which pi shows. `AGENTS.md` and `test/` are not published, because the `files` list in `package.json` leaves them out.

## Git identity (required)

- Commit and push **only** as `Duncan Beard <duncan@duncanbeard.com>`. This is the user's explicit choice for this repo. Never use an `@microsoft.com` address or the `duncanbeard_microsoft` account.
- Windows git's global identity is the Microsoft one. This repo's local config overrides it and must stay set. On a fresh clone:
  ```bash
  git config user.name "Duncan Beard"
  git config user.email "duncan@duncanbeard.com"
  ```
  Before every commit, `git config user.email` must print `duncan@duncanbeard.com`.
- The remote URL includes `DuncanBeard@` so that Git Credential Manager picks the personal account:
  ```bash
  git remote set-url origin https://DuncanBeard@github.com/DuncanBeard/pi-default-timeout.git
  ```

## Package rules

- Keep `pi-package` in `keywords`.
- Packages that pi provides (`@earendil-works/pi-ai`, `pi-agent-core`, `pi-coding-agent`, `pi-tui`, `typebox`) belong in `peerDependencies` with the range `"*"`. Never in `dependencies`. The tests use only Node built-ins and pi itself.
- `files` lists exactly what gets published. After changing it, run `npm pack --dry-run`.
- This repo is public. Keep internal hostnames and details out.
- Run every shell command with an explicit timeout. Unbounded commands are the bug this package exists to fix.

## Test

Load check, which doesn't call a model. Don't use `pi --help` for this, because it doesn't report extension load errors. A load failure prints `Extension ... error` on stderr; no such line means it loaded. A trailing EPIPE trace from `pi` is harmless:

```bash
{ printf '{"id":"1","type":"get_commands"}\n'; sleep 8; } | timeout 60 pi --mode rpc --no-session -ne -ns -np --offline -e . 2>/tmp/rpc.err >/dev/null
grep -i "extension.*error" /tmp/rpc.err || echo "OK: loaded"
```

Tests, which take about 15 seconds and call no real model:

```bash
node --test test/
```

JSON mode doesn't surface `ctx.ui.notify`, so the invalid-setting warning is not asserted.

## Release

1. Commit with the identity above. The working tree must be clean.
2. Bump the version and tag, then push:
   ```bash
   npm version patch   # or minor / major
   git push --follow-tags
   ```
3. Add a `CHANGELOG.md` entry for the version before bumping.

Git installs track the repo, so this is all a release needs. To publish to npm as well, follow the steps in `pi-registry-update`'s `AGENTS.md`.
