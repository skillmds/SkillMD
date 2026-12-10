# Changelog

All notable changes to `get-skill` (published as `skillmds` until 1.3.6) are documented here. Versions follow [semver](https://semver.org).

## 1.5.2

- **A plugin skill installs when its source repo deleted one of its files.** A companion file the registry only links to, and the source repo now answers 404 or 410 for, is left out and named in one line, and the rest of the skill installs. Before, `add plugin:…` blocked the whole skill (`could not fetch …: HTTP 404`). A file the registry holds itself, or any other error, still blocks the skill. Single-skill installs already worked this way.

## 1.5.1

- **A program file is never installed.** The installer drops any native program file a skill's files contain, whatever the registry or a repo sent: by name (`.exe .dll .so .dylib .scr .msi .com .sys .cpl .ocx`) and by content (Windows PE, ELF and Mach-O images, universal binaries included, so a renamed `tool.txt` is caught; Java class files are not). The files left out are named once, in one short line. The same rule applies to `skillmd_install`, `update` and every install route.
- **Warnings from the registry.** When a skill's record carries threat labels, `add` prints them in plain words: "This skill includes a program file. It is not installed." (`ships_binaries`) and "This skill runs code when installed. Review it before using it." (`install_hook`); `skillmd_install` returns them as `warnings` in its result. The install carries on. `--deny install_hook` and `--deny ships_binaries` (and `deny` in the MCP tool) refuse such a skill; the existing flag names work as before.
- **A pinned skill is read at its pinned commit or not at all.** When a pack's registry bundle is unavailable and its pinned source commit is gone, `add`, `update` and `skillmd_install` stop with a clear message instead of installing the source repo's default branch. A skill with no pinned commit is read as before. `update` keeps the installed version.
- **A held or removed skill says so.** A skill the registry no longer serves (404 on its record or its bundle) ends with "This skill is not available on SkillMD." and a non-zero exit, and is not looked up as a GitHub repository.

## 1.5.0

- **Installing a skill installs the skills it depends on.** A skill that hands its work to another (`Call the Skill tool with "grilling"`, `Invoke the tdd skill`) is an empty shell without it, so `add` installs what it calls too, silently and at any count, with one plain line each: `also installs grilling (used by grill-me)`. Dependencies never cross owners, a skill that is already installed is left alone, and one that fails a check is a normal blocked skill while the one you asked for stays installed.
- **The registry says which, in one request per skill.** `add` asks `GET /api/skills/:owner/:name/deps` (three levels deep, all four kinds at once) and decides on its side: `skill_tool` and `invoke` edges that hang off the skill or off a dependency already accepted install on their own; `see` and `link` edges, and a call that hangs off one of those, are only related. If the registry can't answer for any reason (404, a 5xx that outlasts the retries, no connection), `add` reads the SKILL.md instead and follows `skill_tool` and `invoke` references, three levels deep, among the plugin's own members and the same owner's skills. A run with more than five skills (a plugin) reads bodies and asks the registry only about names the run doesn't already hold.
- **`related:` and `--with-related`.** Skills a skill only points at are listed on one dim line, `related: a, b (add --with-related to install)`, left out when a run has more than three skills; `--with-related` installs them as well. `--no-deps` installs only what was asked for and looks nothing up, for CI. `--json` keeps `alsoInstalled` and adds `related: [{ slug, kind, via }]` when there is something to list.
- **`skillmd_install` (the stdio MCP tool) does the same.** It uses the same resolver, vets each dependency by the same rules as the skill (validation, `deny`, integrity), writes it with the same scope, agents and mode, and reports `also_installed: [{ slug, used_by }]`, `related: [{ slug, kind, via }]` and `also_blocked: [{ slug, reason }]` (each only when there is something to report). New optional input `with_related` installs the related ones too. The server's registry client now retries a busy registry.
- **Replaces the 1.4.0 pointer detector.** The detector is the registry's own `extractSkillRefs`, so the site and the CLI read a body the same way; the depth is three, not two, and a reference inside a code fence counts.

## 1.4.0

- **`add plugin:owner/slug` makes two requests instead of dozens.** It asks the registry for the plugin's manifest and its archive together, builds every member's files from them, checks each file's sha256 where the registry holds one, and requests only a companion the archive lacks, from the address the manifest gives for it (six at a time). A 39-skill plugin used to cost 43 requests, 22 of them rate-limited. Only the registry you pointed `--api` at, and the GitHub raw hosts, are ever fetched from; your token goes to the registry alone. A registry with no manifest route (older, or self-hosted) is read the previous way: member list, archive, then one bundle per pack, now four at a time and no faster than four a second.
- **A busy registry is waited out.** Registry requests on the plugin path retry on 429, 502, 503 and 504 and on network errors, up to three times: they wait the `Retry-After` the server sent (seconds or a date), else 1 s, 2 s, 4 s, and never more than 10 s at once. A server that asks for longer, or that is still busy after the retries, ends the install with the wait it asked for ("rate limited by the SkillMD API, try again in 37 s"). A 404 is never retried.
- **A pack is never installed as its SKILL.md alone because a download failed.** A plugin member whose files cannot all be had (a file that never arrives, a checksum that disagrees, an unsafe path) is not installed: it is reported with the exact reason ("could not fetch agents/openai.yaml: HTTP 429, retry in 2 s"), the other members install, and the run exits 1. A pack that really has no companion files still installs normally. The warning for a bare `owner/name` pack the registry could not serve whole is unchanged.
- **Installing several skills prints a header, a line per skill and one summary.** Plugins, `--skill '*'` and multi-skill repos used to print a line per agent for every skill. They now print `Installing <name>, 39 skills, to 5 agents`, one `✓ name  score 90  docs_only` line per skill, failures together after them, and `39 installed · 5 agents (…) · linked · 4.2 s`. A skill that went to different agents than the rest, or replaced an install, says so on its own line. Installing one skill, and `--json`, print what they did before. The internal remarks about how a plugin was assembled and about companions the registry holds no checksum for are no longer printed; `--json` still lists them under `warnings`.
- **A skill that points at another skill brings it along.** When a skill's body hands its work to another by name (`Call the Skill tool with "grilling"`, `Invoke the tdd skill`), that skill is installed too: from the same plugin or source first, then from the same owner in the registry, when it exists, is public and comes from the same source repository. Followed twice and no further, never the same skill twice, a skill that is already installed is left alone, and a pointer that leads nowhere is silent and never fails the install. The terminal says `also installs grilling (used by grill-me)`; `--json` adds `alsoInstalled` when something was pulled in. With `--skill` on a plugin, only the chosen members and the ones they point at are completed.
- **Install-count pings are capped at four in flight** and are still best-effort: never retried, never waited for, and still off when telemetry is disabled.

## 1.3.13

- **`skillmd login` now logs in from the browser.** It prints a short code and a skillmd.com address (and opens it), you approve the code there, and the token is stored for the API base that issued it, exactly as before. Ctrl-C cancels. `--token` and `SKILLMD_TOKEN` still work and are what to use in CI and agent shells, where `login` exits 1 and says so.
- **`skillmd logout` also revokes the token on the server** (best effort, 3 seconds, only at the host the token was issued for, never over plain http), then removes it locally as before. A server that can't be reached never fails the logout.

## 1.3.12

- **`--ref` and the registry fallbacks now read the skill's real source repository.** A registry slug is not a GitHub repo: `antfu/vite` lives in the `antfu/skills` repo. `add owner/name --ref <ref>` used to ask GitHub for a repo named `owner/name` and fail with a 404. It now reads the skill's source repository at that ref (a pack's whole folder, a single's SKILL.md) and records that GitHub source in the lock file, so `update` follows the same ref. A ref that can't be read, or a skill with no GitHub source repository, is an error; no other version is installed in its place.
- **A registry skill is no longer looked up as `owner/name` on GitHub.** When the registry has the skill but can't serve its bundle (for example an oversized one), `add` reads the skill's source repository at the pinned commit, then falls back to the registry's own SKILL.md. A GitHub repo named `owner/name` is still read when the registry has no such skill, or can't be reached at all.

## 1.3.11

- **Repository links point at github.com/skillmds/SkillMD,** the repo's new name: the package metadata, the MCP registry manifest and the READMEs. The old address still redirects. This also lets npm's provenance view resolve the source commit, and brings `skillmds` back in step with `get-skill`.

## 1.3.10

- **find-skills is now find-a-skill.** SkillMD's skill-finder shared its name with Vercel's widely installed `find-skills`, and both go into the same `~/.agents/skills` folder, so for anyone who already had Vercel's the offer after an install could only fail. It is now `skillmd/find-a-skill`, the old `skillmd/find-skills` address redirects to it, and an earlier install under the old name counts as already added.
- **A failed follow-up install says why.** When the find-a-skill offer can't install, the message gives the reason (for example a folder already in the way) instead of "try later", along with the command to add it yourself.

## 1.3.9

- **A new look.** `npx get-skill` on its own now opens with the SkillMD logo, its two orange squares dropping into place, and the menu right under it. Any key skips the animation, which takes under a second.
- **Brand colours throughout.** Every question, picker and confirmation uses the SkillMD orange instead of cyan. Pickers show a one-line key reminder (`↑/↓ to move · enter to choose`, `space to select · enter to confirm`). Success is still green, warnings yellow and errors red.
- **Loading lines made from the logo's squares.** Fetching a skill, searching, installing, updating, checking and publishing each show a small animation built from the two squares while they wait. `search`, `info`, `update`, `check` and `publish` show it on stderr and erase it when done, so their output is unchanged.
- **Quiet where it should be.** Nothing animates in CI, when output is piped, with `--json`, or when an agent runs the CLI. With colour turned off (`NO_COLOR`) the logo prints plain. Consoles without block characters get the previous ASCII spinner.
- Prompts now run on `@clack/core` directly, in place of `@clack/prompts`.

## 1.3.8

- **Skills install all their files.** `add`, `update` and the MCP install tool now fetch every registry skill's bundle, not only skills marked as packs. Some skills were recorded as single-file while carrying scripts or references, and installed only their SKILL.md. A single-file skill whose bundle can't be reached still installs from its SKILL.md, as before.

## 1.3.7

- **The package is now `get-skill`.** Install and run it as `npx get-skill add owner/name`, `npx get-skill search "pdf"`, and so on; MCP clients start the server with `npx -y get-skill`. `npm i -g get-skill` installs the `get-skill` and `skillmd` commands. Every release is still published as `skillmds` too, with identical contents, so existing setups keep working.

## 1.3.6

- **Installed skills name where they came from.** A skill installed from the registry (with `add`, `update` or the MCP install tool) gets one line in its frontmatter, `metadata.source: https://skillmd.com/skills/<owner>/<name>`, so an agent reading it knows its SkillMD page. Every other byte is the author's: an existing `metadata` block gains that one line, and an author's own `metadata.source` is never replaced. The line is added after the integrity checks, and the lock file's digest still covers the bytes the registry served, so `update` is unaffected. GitHub, gist and local installs are written exactly as fetched.
- **find-skills, offered once.** After your first successful install in a terminal, `add` asks once whether to also add `skillmd/find-skills`, a skill that tells your agent to look on SkillMD when a task needs know-how it doesn't have, and to vet what it finds before suggesting it. Yes or no, it never asks again; an agent running the CLI, `-y` and `--json` are never asked.

## 1.3.5

- **The agent picker now says why Claude Code isn't in it.** `add plugin:owner/slug` installs the plugin into Claude Code as a real plugin first, then asks which other agents should get its skills, leaving Claude Code out so it doesn't get the same skills twice. The question read "Which agents do you want to install to?", and the confirmation only printed after the run, so the list looked as if Claude Code hadn't been detected. It now asks: `Claude Code already has <plugin> as a plugin. Which other agents should get its skills too?`

## 1.3.4

- **A companion file that its source repo no longer serves no longer fails the install.** When a registry pack links to a file the upstream repo has since deleted or moved, `add` (and the MCP install tool) now installs everything else and warns which files are missing, e.g. `1 companion file is gone from the source repo and was not installed (scripts/gone.ts)`. Before, one such link failed the whole bundle and `add owner/name` fell back to fetching the slug as a GitHub repo, ending in a misleading 404 with nothing installed. `update` stays strict: it never replaces a full install with a partial one.

## 1.2.0

`skillmd add` was rewritten. It no longer copies a skill into every agent folder it can find: it writes **one canonical copy** and links that copy into the agents you chose, in the scope you chose, and records what it did in a lock file.

### Never litters your folders

- In a terminal, `add` asks **Installation scope: Project / Global** before writing anything, then which of the detected agents to link into. The agent selection is remembered and pre-checked next time.
- With `-y`, `--json`, piped stdin, or inside a host agent (Claude Code, Cursor, Codex, Gemini CLI, CI) the scope is auto-detected: **project** when the current directory carries `.git`, `package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`, `AGENTS.md`, `CLAUDE.md`, `skills-lock.json` or an agent dot-dir, **global** otherwise. The run says which it picked.
- A piped run with neither `-y` nor a scope flag now **exits 1 with a hint** instead of guessing. Running `skillmd add owner/name` from your Desktop no longer scatters `.claude/`, `.cursor/`, `.codex/`, `.agents/` there.
- New `-p, --project` forces the current directory; `-g, --global` is unchanged. Cancelling a prompt installs nothing.
- Project installs only touch agents that are **already present in the project** (or named with `-a`) — `add -p` never creates a folder for an agent the project does not use.

### One canonical copy, links everywhere

- The skill's files are written once to `.agents/skills/<name>` (project) or `~/.agents/skills/<name>` (global). Each chosen agent directory gets a **junction** (Windows) or **symlink** (everywhere else) pointing at it; if the filesystem refuses, the CLI falls back to a copy and says so.
- `--mode link|copy` picks between the two (`link` is the default). The old `--copy` spelling still works as a hidden alias.
- Writes are staged and moved into place, so an interrupted install never leaves a half-written skill behind.
- `add` refuses to replace a skill installed from a **different source**, or a directory it does not track, unless you pass `--force`.
- Local directory sources install **all** of the skill's files. GitHub and gist sources install `SKILL.md` only for now; registry installs deliver the full bundle.

### Lock files

- Project installs write `skills-lock.json` next to your code — sorted, no timestamps, designed to be committed and to produce clean diffs. Global installs write `~/.skillmd/lock.json`.
- Each entry records the `source`, the `commit_sha` it came from, a `digest` of the installed files, the `agents` it is linked into, and the link `mode` per agent. `list`, `update`, `check` and `remove` all read it.

### Real source grammar

One parser now decides what a `<source>` argument means, and every command uses it:

- `owner/name` — a registry slug (GitHub is the fallback).
- `owner/repo#ref` — a branch, tag or commit.
- `owner/repo/sub/path` — a subdirectory of a repo.
- `owner/repo@skill` — one named skill inside a repo or pack.
- `github:owner/repo` / `gh:owner/repo` — force the GitHub reading of a bare `owner/name`.
- GitHub `tree/` and `blob/` URLs, with the ref in the URL preserved (a `blob` URL pointing at a `SKILL.md` resolves to its directory).
- Gist URLs.
- `--ref <ref>` overrides the ref on any GitHub source; `-l, --list` prints the skills a source contains without installing anything.
- GitLab and `git@`/`ssh://` sources get a clear "clone it locally and run `skillmd add ./path/to/skill`" message instead of a confusing 404.

### Production behaviour

- **`list` / `ls`** — both scopes by default (`-g`, `-p` to narrow, `-a` to filter by agent, `--json`). Columns: name · scope · agents · mode · source. Skills that are on disk but not in a lock file — hand-made, or installed by 1.1.x — are tagged `untracked`.
- **`remove` / `rm`** — takes `[names...]` or opens a picker; confirms unless `-y`. `--all` removes everything in scope (not combinable with names). `-a` unlinks only those agents and leaves the canonical copy alone; `-g`/`-p` narrow the scope, both are searched by default. `--json` supported; exits 1 when nothing was removed.
- **`update [names]`** — lock-driven: it refreshes the **full bundle** from the source recorded for each skill, re-lints before writing, and short-circuits when the recorded `commit_sha` has not moved. `--check` reports without writing, `-g`/`-p` narrow the scope, `--json` is supported, and any failure exits 1. Untracked skills are reported and skipped with "reinstall with `skillmd add`".
- **New `check` command** — `update --check` under its own name.
- **`login` / `logout` / `init`** never prompt off a TTY: they exit 1 naming the flags to pass instead of hanging an agent or a CI job. All three accept `--json`.
- A stored token is now **bound to the API host it was saved for**, so a token for one registry is never sent to another. `http://` bases are refused unless you pass `--insecure-http`.
- `--token` on a terminal prints a warning on stderr: it lands in shell history and in every `ps` listing — prefer `skillmd login` or `SKILLMD_TOKEN`.

### Security

- Every file in a registry bundle must carry a sha256 and match it, including companion files delivered by URL. A missing or mismatched hash refuses the install rather than writing unverifiable content. The one exception is the bundle's inline `SKILL.md`: the registry generates that file from the skill's stored record rather than storing it, so there is no hash to compare it against. Every other path, hashed or not, is either verified or refused.
- Registry bundles are capped at **200 files / 20 MB**. Every registry, GitHub raw and gist request carries a **30 s** timeout; the repository download itself runs through `giget`, which takes no deadline — it is bounded instead by the pre-download size check against the GitHub tree API and by the same 200 files / 20 MB caps once the files are on disk. Temp directories are cleaned up on both the success and the failure path.
- Terminal escape sequences are stripped from registry text before it is printed, so a description can never repaint your terminal.
- Windows reserved device names (`con`, `nul`, `lpt1`, …) are refused as skill or file names.
- The install-count `POST /api/skills/<owner>/<name>/install` (body `{"via":"cli"}`, nothing else) is documented in the README and skipped entirely when `SKILLMD_NO_TELEMETRY=1` or `DO_NOT_TRACK=1` is set.

### MCP server rewritten in TypeScript

- The server is now TypeScript on the same code path as the CLI — one installer, one source parser, one sanitiser, one set of schemas.
- `skillmd_install` gained `scope`, `agents`, `mode`, `force` and `deny`, and installs through the canonical-copy-plus-links model like the CLI.
- `dest` is **deprecated**: it is accepted only when it points at a known agent skills directory. Use `scope` + `agents`.
- `skillmd_lint` diagnostics declare the correct severity enum (`warn`, not `warning`).
- `skillmd_list_saved` results go through the same sanitiser as every other tool's output.

### Agent table refreshed

- codex, goose, amp and zed use the cross-agent `.agents/skills` convention; gemini-cli uses `.gemini/skills`; antigravity uses `.agent/skills`; droid uses `.factory/skills`.
- `CLAUDE_CONFIG_DIR` and `CODEX_HOME` relocate those agents' global directories.
- Project-only agents (eve, promptscript) no longer claim a global directory.
- Legacy directories stay in the detection list, so an existing install is still found.

### Removed

- `--copy` is now a hidden alias of `--mode copy` (still works, no longer advertised).
- The `yaml` dependency — nothing imported it since the validation engine moved to `@skillmds/core`.
- `lint`'s undocumented `check` alias, which collided with the new `check` command. Use `skillmd lint`.

### Upgrade notes

- A token saved by an earlier `skillmd login --api <other-host>` is now treated as bound to `api.skillmd.com`. If you use a different registry, re-run `skillmd login --api <url>`.
- Skills installed by 1.1.x show as `untracked` in `list` and are skipped by `update`. Re-run `skillmd add` on them once to bring them under the lock file.
- If a script used `skillmd check .` to lint, change it to `skillmd lint .` — `check` now reports available updates.

## 1.1.2

- **MCP tool metadata.** Every tool now declares a `title`, `annotations` (all read-only except `skillmd_install`, none destructive), an `outputSchema`, and a description on every parameter; list-returning tools respond with `structuredContent: { items }`, `skillmd_lint` and `skillmd_install` return structured results, and refusals are flagged `isError`.
- **Server metadata.** `initialize` reports a title, description, website URL, icons and usage instructions.
- No behavior changes to what the tools do.

## 1.1.1

- Releases are now published through npm Trusted Publishing (OIDC from GitHub Actions) with provenance; no long-lived npm tokens exist for this package.
- README: links to the registry's browse surfaces (search, categories, publishers, per-agent install guides, docs, stats) so the npm page points at where the skills live.
- No CLI or MCP behavior changes.

## 1.1.0

- **Open source.** `skillmds` now develops in the open at [github.com/skillmds/skillmd](https://github.com/skillmds/skillmd), and a MIT `LICENSE` file ships in the package (the manifest always claimed MIT; now the text does too).
- **The validation engine is its own package.** The lint/security/quality engine is published as [`@skillmds/core`](https://www.npmjs.com/package/@skillmds/core) and consumed as a regular dependency. The bundled `vendor/` copy is gone — anything that deep-imported `skillmds/vendor/index.js` (an undocumented internal) should import `@skillmds/core` instead.
- MCP setup snippets standardize on the server alias `skillmd` (`claude mcp add skillmd -- npx -y skillmds`). Existing configs with other aliases keep working — the alias is client-side.
- README correction: registry installs have not been gated on verification since 1.0.16.
- No CLI or MCP behavior changes.

## 1.0.21

- **No more `tar@6` deprecation warning on install.** Upgraded `giget` 1.x → 3.x, whose GitHub downloads no longer depend on the deprecated (and CVE-flagged) `tar@6.2.1`. The `skillmds` dependency tree is now tar-free; download behavior (`skillmd add <github url>`, pack fallbacks) is unchanged.

## 1.0.20

- **`skillmd add` now installs to every agent on your machine.** Detection is machine-level (an agent's config dir under your home, e.g. `~/.cursor`), so agents no longer need a pre-existing `skills/` folder to be targeted. The agent registry grows from 5 to **60+**: Gemini CLI, Antigravity, Kiro, Warp, GitHub Copilot, Cline, Roo Code, Goose, Trae, Qwen Code, Amp, OpenClaw, Kilo Code, Hermes (Nous Research), Continue, Devin, OpenHands, Replit, Mistral Vibe, Zed, Kimi Code, Droid (Factory), Crush, Augment, Junie, and more — with per-agent dirs matching each agent's own convention (`~/.codeium/windsurf/skills` for Windsurf, `~/.gemini/antigravity/skills` for Antigravity, etc.). Agents sharing the cross-agent `.agents/skills` convention are written once and labelled with every agent they serve. `-a/--agent` still overrides.
- Running from your home directory now behaves like `--global` (project scope rooted at `$HOME` *is* the global scope), so agents whose global skills live outside `~/<agent>/skills` get the right directory.

## 1.0.19

- **Clear diagnostics when the registry is blocked.** In sandboxed or proxied environments that deny network egress to `api.skillmd.com`, `skillmd add owner/name` used to fall back to GitHub and surface a misleading "repo not found" error. The CLI now tells 404 ("not in the registry" — GitHub fallback proceeds as before) apart from unreachable (DNS failure, proxy 403, 5xx): if the GitHub fallback also fails, the error names the blocked registry and says what fixes it (allowlist `api.skillmd.com`, or install via the SkillMD MCP server); if the fallback succeeds, a warning notes the copy came from GitHub, not the registry.

## 1.0.18

- **Cleaner tool output for agents.** `skillmd_search`, `skillmd_trending`, and `skillmd_recommend` no longer echo site-oriented fields (`avg_rating`, `rating_count`, `install_count`, `save_count`, `verified`, `type`, `owner_avatar`, `category_slug`, and the internal `confident` ranker flag). Results now carry just what an agent needs to pick a skill: slug, title, description, category, agents, repo stars, and the install snippet.
- **Quality score no longer punishes ordinary skills.** The security flags (`reads_secrets`, `network_calls`, `executes_scripts`) are pattern matches against prose and code samples, not proof of anything unsafe — they now cost 2/1/5 points respectively (was 25/8/15), so a skill that merely documents an env var or a URL keeps its high score. Verified skills are floored at 85 (unless the content fails to parse). `skillmd_lint` passes a skill's verified status through to the score.

## 1.0.16

- **Installs are no longer gated on verification.** Any skill installs directly — verified or not — with no flag, no prompt, and no second step, from both the CLI (`skillmd add`) and the MCP `skillmd_install` tool. Security flags (network_calls, executes_scripts, reads_secrets, docs_only) are still shown on the result as information, but never block. `--deny <flag>` remains available as an opt-in for anyone who wants to exclude a flag; `--allow-unverified` is now a no-op kept for backward compatibility.

## 1.0.15

- Search is now **browsable in the interactive menu**: arrow through results, press Enter on one to see a card, and install it to your project or user directory — all without leaving the CLI (`← Back` at each level; Esc goes up one step, never quits).
- Search results are clean two-line entries showing the source repo's **star count** (e.g. `★ 223.7k`) instead of the placeholder rating, with the description truncated to fit your terminal.
- Fixes for narrow terminals: result rows are width-budgeted so they don't wrap and garble the menu; the result card prints once instead of repainting on every action.

## 1.0.14

- Interactive menu (`skillmds` in a terminal) no longer exits after one action — it returns to the menu until you pick **Quit**; cancelling a sub-prompt goes back to the menu instead of quitting.
- "List installed skills" now shows project **and** global skills together, tagged `[agent/scope]`, replacing the misleading "Include global skills?" prompt (which actually toggled global-only vs project-only). Invalid skills show the parse reason.
- The in-menu command reference now includes `info`.

## 1.0.13

Safe & easy installs release.

- **Packs install their full file tree.** `skillmd add owner/pack` now downloads the pack's source directory (pinned to the registry's commit; falls back to the default branch with a warning if the pin is gone upstream), so `assets/` and `references/` files referenced by SKILL.md actually exist. Hardened: symlinks are skipped, 200-file/20MB caps, temp dirs cleaned up.
- **Unverified skills prompt instead of hard-blocking.** Interactive installs show the lint score and security flags and ask before installing; non-interactive installs (and `-y`) still require the explicit `--allow-unverified`. Blocked output links the skill's page for review.
- **New `skillmd info <slug>`** shows verification status, security flags, rating, provenance (source repo @ commit), and the install snippet. Unknown subcommands now print a proper error instead of silently starting the MCP server.
- **MCP `skillmd_install` gained the CLI's safety gates**: refuses unverified skills unless `allow_unverified: true` (only after explicit human approval), validates before writing, reports security flags, and guards against malformed skill names.
- **Installs are exact.** The registry now stores the published SKILL.md verbatim (`raw_md`) and installs deliver it byte-for-byte; reconstructed frontmatter (legacy rows) is YAML-quoted so descriptions with `:`/`#`/quotes can't corrupt the file.
- Description limit aligned with Claude Code's real spec (1024 chars, was 500) — valid skills are no longer flagged "(invalid SKILL.md)" by `skillmd list`, and `list` now says *why* a file is invalid.

## 1.0.12

- Registry-native `skillmd` CLI shipped inside `skillmds`: `search`, `add`, `list`, `remove`, `update`, `publish`, `login`/`logout`, plus lint/scan/rules/init. (Release notes added retroactively.)

## 1.0.11

- Security flags render with full readable labels, each with its own marker: `⚑ Executes Scripts  ⚑ Calls Network  ⚑ Reads Secrets`.

## 1.0.10

- Quality score is now a composite of spec correctness, completeness, and **security risk** — skills that read secrets, execute scripts, or make network calls score lower (a risky/stub skill is no longer a green 100).
- Lint output ends with a **Failed** section listing each failure's rule, message, and full path, so problems don't scroll off in a large run.
- New `--errors-only` flag to show only failing skills.
- Fixed emoji spacing/overlap; rule ids are grouped by severity per skill.
- The closer states how many skills failed instead of a vague "Problems found".

## 1.0.9

- Compact lint output: one line per skill (status dot, score, name, rule-id chips) with a single summary line, instead of a tall multi-row block per skill. Linting a single skill still shows full diagnostic messages.

## 1.0.8

- `skillmds` with no command in a terminal now opens the interactive CLI menu; it only starts the MCP server when launched over piped stdio (how MCP clients run it). Previously a bare `npx skillmds` in a terminal appeared to hang on the silent MCP server.

## 1.0.7

- Nicer CLI output: colored PASS/FAIL, quality-score bars, `ERROR`/`WARN`/`INFO` badges, and a summary with average score.
- Running `skillmd` (or `skillmds`) with no command on a terminal now opens a guided interactive menu (lint, scan, search, init, list). Piped/CI still prints help.
- Progress spinner while scanning.

## 1.0.6

- Bundle the banner image in the package and serve it via jsDelivr so it renders on the npm page (the previous absolute URL was unreachable).

## 1.0.5

- The `skillmds` binary now dispatches: `skillmds <command>` (lint, scan, add, …) runs the CLI, while `skillmds` with no command starts the MCP server. This makes `npx skillmds lint .` work without the `-p` flag.

## 1.0.4

- `skillmd lint`/`scan` print a progress line to stderr and warn when scanning a home directory, so a directory scan never looks like a frozen blank screen.
- Directory scans skip large build/OS directories (`AppData`, `node_modules`, `target`, …) and cap recursion depth, so `lint .` in a big tree terminates quickly.
- Clearer message when no `SKILL.md` is found.
- Bare `skillmd` (no command) prints help.

## 1.0.3

- CLI (`skillmd`) and MCP server (`skillmds`) now report their version from `package.json` instead of a hardcoded string.
- READMEs rewritten; added this changelog.

## 1.0.2

- `skillmd lint`: skip directories that cannot be read (e.g. `EPERM` on protected system folders) instead of aborting the scan.

## 1.0.1

- Fix `skillmd_lint` in the MCP server: keep `yaml` external in the bundled engine so it loads at runtime (bundling a CommonJS module into ESM raised `Dynamic require of "process"`).

## 1.0.0

- Add the `skillmd` CLI, shipped alongside the MCP server in this package. Commands: `lint`/`check`, `scan`, `rules`, `init`, `search`, `add`, `list`, `remove`, `update`, `publish`/`submit`, `login`, `logout`.
- Validation engine shared with the SkillMD registry: `SKILL.md` parser, lint rules `SK001`–`SK040`, security scan, quality score, and `text`/`json`/`sarif`/`github` output.
- Add the `skillmd_lint` MCP tool.
- MCP server and CLI authenticate with `Authorization: Bearer` tokens.

## 0.1.1

- Initial MCP server: `skillmd_search`, `skillmd_get`, `skillmd_install`, `skillmd_trending`, `skillmd_recommend`, `skillmd_list_saved`.
