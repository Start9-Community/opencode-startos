<p align="center">
  <img src="icon.svg" alt="OpenCode Logo" width="21%">
</p>

# OpenCode on StartOS

> Everything not listed in this document should behave the same as upstream
> OpenCode. If a feature, setting, or behavior is not mentioned here, the
> upstream documentation is accurate and fully applicable — see the
> Documentation section of `instructions.md` for links.

[OpenCode](https://github.com/anomalyco/opencode) is an open-source AI coding
agent. This package runs the OpenCode server and its browser interface on
StartOS, so coding sessions in a repository are driven from a web page on the
network instead of a terminal on the same machine.

---

## Table of Contents

- [Image and Container Runtime](#image-and-container-runtime)
- [Volume and Data Layout](#volume-and-data-layout)
- [File Models](#file-models)
- [Dependencies](#dependencies)
- [Network Access and Interfaces](#network-access-and-interfaces)
- [Installation and First-Run Flow](#installation-and-first-run-flow)
- [Actions](#actions)
- [Tasks](#tasks)
- [Health Checks](#health-checks)
- [Backups and Restore](#backups-and-restore)
- [Limitations and Differences](#limitations-and-differences)
- [Quick Reference for AI Consumers](#quick-reference-for-ai-consumers)

---

## Image and Container Runtime

The package builds its own image (`./Dockerfile`) rather than wrapping upstream's
Alpine image: a pinned `debian:trixie-slim` base, OpenCode's official glibc
release binary for the target architecture (downloaded from the upstream GitHub
release and checked against a pinned SHA-256), and a general development toolset
the agent can use out of the box:

- `git`, `git-lfs`, `openssh-client`, `bash`, `curl`, `wget`, `jq`, `ripgrep`,
  `less`, `file`, `zip`/`unzip`/`xz-utils`, `procps`
- `build-essential` (gcc, g++, make)
- `python3` with `pip`, `venv` and `pipx`, plus `uv`/`uvx`
- `nodejs` and `npm` (Debian's Node 20)

Debian rather than Alpine because most prebuilt binaries the agent fetches
(Python wheels, Node native modules, toolchain installers) assume glibc.
Architectures are `x86_64` and `aarch64`.

One subcontainer, `opencode-sub`, runs everything. The image's entrypoint sets
up the user-level tool environment, then runs the `opencode` binary. The StartOS
command is `serve --hostname 0.0.0.0 --port 4096`. The server runs as the
unprivileged `opencode` user (uid 1000) with `HOME=/home/opencode` and working
directory `/home/opencode/projects`, which is where the web app's folder picker
opens and where new sessions start.

The user cannot install system packages (`apt-get` fails) — a system install
would vanish on the next restart anyway, because the container's root
filesystem is rebuilt from the image every start. User-level installs land in the
persistent home instead, and the image points each tool there:

| Tool               | Installs into                      |
| ------------------ | ---------------------------------- |
| `npm install -g`   | `~/.local` (`NPM_CONFIG_PREFIX`)   |
| `pip install`      | `~/.local` (user install fallback) |
| `uv tool` / `pipx` | `~/.local/bin`                     |
| rustup / cargo     | `~/.cargo`                         |
| `go install`       | `~/go`                             |

Each `bin` directory is on `PATH`, including in login shells
(`/etc/profile.d/opencode.sh`). Debian packages that have to be installed
system-wide go through the **Install System Packages** action, which installs
them as root before OpenCode starts. The installer does not inherit the
user-level tool directories or run from the workspace.

`/root` is a symlink to `/home/opencode`. Releases up to 2.4.1:2 ran OpenCode as
root with this volume mounted at `/root`, and the symlink keeps the absolute
paths those releases recorded working. Privileged processes have a separate
home at `/var/lib/opencode-root`.

SSH is configured with `StrictHostKeyChecking accept-new`: the first connection
to a git host records its key in `~/.ssh/known_hosts` without a prompt the agent
could not answer, and a later key change is still refused.

## Volume and Data Layout

The package declares three volumes.

| Volume    | Mount point                                                                  | Contents                                                                                                                                                                                     |
| --------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `main`    | `/home/opencode` (read-write)                                                | The container's entire home: sessions, credentials, repositories, projects, and OpenCode's own config, state, and cache.                                                                     |
| `startos` | `/etc/opencode-trust` (read-only, `provider-trust/` only, while a CA is set) | StartOS-side state: `store.json`, holding the generated login password, the configured providers' API keys and the connected local-model services, and the optional `provider-trust/ca.pem`. |
| `mounts`  | not mounted                                                                  | The read-only `public` volumes of connected vLLM and llama.cpp services, where the package reads each one's API key and served model. Not backed up.                                         |

`main` is mounted over the `opencode` user's home directory. Container init
hands the volume root to that user. Everything OpenCode writes under
`/home/opencode` persists across restarts and updates:

- `~/projects/` — the default folder for projects; created on every start if missing.

- `~/.local/share/opencode/` — the sessions database (`opencode.db`) plus its `-shm`/`-wal` files, `log/`, and `repos/`.
- `~/.config/opencode/` — OpenCode's global configuration.
- `~/.local/state/opencode/` and `~/.cache/opencode/` — state and cache.

`/tmp/opencode` (OpenCode's temporary directory) is **not** on a volume and is
lost on restart; treat anything only in there as scratch.

Only the optional public CA directory is mounted from `startos`. The running
server cannot read `store.json` — it receives the login password as
`OPENCODE_PASSWORD` and each configured provider's API key as an
`OPENCODE_KEY_<ID>` variable instead.

## File Models

The package owns three file models.

| File                                  | Format | Keys                                                               | Seeded by                                | Rewritten by                  |
| ------------------------------------- | ------ | ------------------------------------------------------------------ | ---------------------------------------- | ----------------------------- |
| `startos/store.json`                  | JSON   | `adminPassword`, `providerKeys`, `localBackends`, `systemPackages` | the **Set Admin Password** action        | the four actions, on each run |
| `main/.config/opencode/opencode.json` | JSONC  | `$schema`, `providers`, `model`                                    | the **Configure Model Providers** action | the same action, on each run  |
| `startos/provider-trust/ca.pem`       | PEM    | —                                                                  | the **Configure Provider CA** action     | the same action, on each run  |

`adminPassword` is stored in clear text because the server reads it verbatim
from `OPENCODE_PASSWORD` and cannot be given a hash. There is no default: it is
absent until the user runs the action, which is what the [task](#tasks) waits
for. `providerKeys` maps a configured provider's id to its API key, and has no
default either. `localBackends` lists the package ids Connect Local Models
connected. `systemPackages` lists the Debian packages Install System Packages
installs on every start. The PEM file is optional and holds one public CA
certificate.

Both JSON schemas are permissive (`z.looseObject`, every key optional), and the
package writes each file only from an action — never at startup, and never to
normalize or repair it. A hand edit therefore survives:

- In `store.json`, the running server watches the file and restarts with the new
  value.
- In `opencode.json`, OpenCode watches the file and reloads it without a restart.
  The package leaves every key it does not own — including whatever OpenCode
  writes there itself — as it found it.

`opencode.json` is OpenCode's own global configuration, at the path OpenCode
reads it from. The package models it so the Configure Model Providers action can
write provider entries; it is not generated or seeded otherwise. The StartOS
actions that read or save it do so as `opencode` in a temporary subcontainer
with only the home volume mounted. Comments and trailing commas are accepted,
but saving reserializes the file as JSON without its comments or formatting.

## Dependencies

Three optional dependencies, each enabled while **Connect Local Models** has it
connected and it is installed; uninstalling one disables it. Each connected
service must meet its version requirement and be running with its `primary`
health check passing. An installed service with no API binding still appears
as a dependency, so an older release surfaces an update requirement.

| Dependency  | Reached at                                    | Read from its `public` volume | OpenCode provider id |
| ----------- | --------------------------------------------- | ----------------------------- | -------------------- |
| `ollama`    | its API binding's bridge address              | nothing                       | `ollama`             |
| `vllm`      | its API binding's bridge address              | `apiKey` and the served model | `vllm`               |
| `llama-cpp` | its Bearer-gated API binding's bridge address | `apiKey`                      | `llama-cpp`          |

The package hands each connected service to OpenCode as a provider in
`OPENCODE_CONFIG_CONTENT`, a config layer OpenCode merges over
`opencode.json`; nothing is written to the file. A service that is installed
but not yet resolvable — not running its API binding, or vLLM with no model
selected — is left out until it is, and OpenCode restarts when it appears.

- **Ollama** uses OpenCode's built-in Ollama provider, which lists the pulled
  models itself every 30 seconds and reads each one's tool and vision support
  from Ollama.
- **vLLM** is one model: the one vLLM publishes as served. Switching it in
  vLLM's **Set Model** restarts OpenCode onto the new one. Tool calling is on,
  as every vLLM preset serves with a tool-call parser.
- **llama.cpp** is one model, `llama-cpp/current`, labelled `llama.cpp`:
  llama-server answers it with whatever model its **Set Model** chose.

OpenCode reaches hosted model providers and git remotes over its own outbound
network connection.

## Network Access and Interfaces

The service exposes a single interface.

| Interface | Type | Internal port | Protocol | Path | Purpose                                                                                                       |
| --------- | ---- | ------------- | -------- | ---- | ------------------------------------------------------------------------------------------------------------- |
| `ui`      | `ui` | 4096          | HTTP     | `/`  | The OpenCode web app and, under `/api/*`, the OpenCode HTTP API (its OpenAPI document is at `/openapi.json`). |

The interface is not masked: the URL itself contains no credential. Access is
gated by the server's own login rather than by anything in the address, so what
the user opens, and how, is up to the user's gateway choices.

## Installation and First-Run Flow

Installing the package raises a single **critical** task — see [Tasks](#tasks) —
and the daemon does not start until it is cleared. There is no setup wizard to
complete and nothing to configure on disk.

1. The user runs the **Set Admin Password** action, which generates and stores
   the login password and returns it.
2. The daemon starts with `OPENCODE_PASSWORD` set to that value.
3. The user opens the `ui` interface, signs in on the web page with the username
   `opencode` and that password.

Model providers are not preconfigured. Hosted providers connect in the web app
itself, under **Settings → Providers**; the **Configure Model Providers** action
adds an OpenAI-compatible endpoint the web app's own catalog has no entry for,
and **Connect Local Models** connects the Ollama, vLLM or llama.cpp service on
the same server. The package adds no files OpenCode did not already expect of it.

Every start runs two oneshots in the subcontainer: `projects-dir` creates
`~/projects` as `opencode` if it is missing, and `system-packages` installs the
Debian packages as root if **Install System Packages** saved any. The `opencode`
daemon starts in `~/projects` as `opencode` after both oneshots succeed.

Updating from 2.4.1:2 or earlier, and restoring a backup taken on one, runs a
one-time migration that `chown -R`s the whole `main` volume to `opencode`;
those releases wrote it as root.

## Actions

Six user-facing actions. The OS carries each one's id, name, description,
warning, and status gating; what follows is what the metadata cannot express.

### `set-admin-password` — Set Admin Password

- **When to run it.** On a fresh install, to satisfy the first-run task. Later,
  whenever the password should be rotated.
- **What it changes.** Writes `adminPassword` to `startos/store.json`, which
  restarts the running server so it picks up the new value. It touches no other
  file or volume.
- **Cost.** A few seconds, and the service restarts. The upstream server signs
  every existing web session out when its password changes, so anyone already
  signed in must sign in again with the new password.
- **Repeat safety.** Repeatable. Each run mints a fresh password and replaces the
  previous one; it never accumulates.
- **Outputs.** The username `opencode` (unmasked, copyable) and the new password
  (masked, copyable).

### `configure-providers` — Configure Model Providers

- **When to run it.** When OpenCode should use an OpenAI-compatible endpoint the
  web app's own catalog has no entry for — a vLLM, LM Studio, or Ollama server on
  your network. Hosted providers connect in the web app itself, under
  **Settings → Providers**.
- **What it changes.** For each provider in the form, an entry in the `providers`
  map of `main/.config/opencode/opencode.json`, and its API key under
  `providerKeys` in `startos/store.json`; a key given as an `{env:…}` or
  `{file:…}` reference stays in the entry as written instead. Entries carrying
  `package: @opencode/ai/providers/openai-compatible` are rebuilt; an ID collision
  with any other entry is rejected before either file changes. Every other entry,
  and a `model` that names none of the managed entries, is left as it was. The
  `model` key is set when a provider's **Default** toggle is on; with none on, a
  `model` naming a managed entry is dropped. A new or changed API key restarts
  the service, because the server receives it as an `OPENCODE_KEY_<ID>`
  environment variable; a change that touches no key is picked up by the running
  server without a restart.
- **Cost.** Seconds. Nothing outside the two files above is touched, and no
  session, repository, or project is affected.
- **Repeat safety.** The form is prefilled with the OpenAI-compatible entries and
  is the authority for them: leaving one out disconnects it, and an empty form
  disconnects them all. The provider holding the default model opens with
  **Default** on and that model listed first, so saving unchanged keeps the
  default. An existing entry's literal API key or key reference is prefilled; on
  save the literal moves into `providerKeys` and the reference is kept as
  written. Providers using another package are not listed and are not touched.
- **Outputs.** Each provider with the model IDs it serves, and the default model
  when one is set.

### `configure-provider-ca` — Configure Provider CA

- **When to run it.** When an OpenAI-compatible endpoint you use serves a
  certificate signed by a private or self-signed CA — a vLLM or Ollama server
  behind an internal certificate authority, for instance — and the web app cannot
  reach it. Paste the **public** CA certificate only; never a private key.
- **What it changes.** `startos/provider-trust/ca.pem`, one public CA certificate.
  The directory is mounted read-only into the container and the certificate is
  handed to OpenCode as `NODE_EXTRA_CA_CERTS` on startup, so it applies to
  outbound TLS connections. The file lives on a volume and is included in the
  service backup.
- **Cost.** Seconds, and the service restarts so OpenCode re-reads the CA. Nothing
  else is touched, and no session, repository, or project is affected.
- **Repeat safety.** Repeatable. Running it again replaces the stored certificate;
  clearing the field removes trust. The form opens prefilled with the current
  certificate, so saving unchanged keeps it. One CA at a time.
- **Outputs.** None.

### `connect-local-models` — Connect Local Models

- **When to run it.** After installing Ollama, vLLM or llama.cpp on the same
  server, to use its models in OpenCode; again to disconnect one.
- **What it changes.** `localBackends` in `startos/store.json`, which enables
  the matching optional dependency and restarts OpenCode with the service as a
  provider. Nothing in `opencode.json` is touched.
- **Cost.** Seconds, and OpenCode restarts.
- **Repeat safety.** Repeatable. The form lists only the services installed now,
  prefilled with the connected ones; the saved list replaces the previous one.
  A selected service whose provider id already exists in `opencode.json` is
  rejected without saving. Rename or remove that provider first; OpenCode
  overlays same-id providers rather than replacing their models and settings.
- **Outputs.** None.

### `set-up-git` — Set Up Git

- **When to run it.** Before OpenCode commits or pushes, and again to change the
  commit author.
- **What it changes.** `git config --global user.name` and `user.email` in
  `~/.gitconfig`, and, only if `~/.ssh/id_ed25519` does not exist, a new
  passphrase-less ed25519 key pair there. Runs as `opencode` in a temporary
  subcontainer with `main` mounted; the service does not restart.
- **Cost.** Seconds.
- **Repeat safety.** Repeatable. The form is prefilled from the current git
  config; an existing key is never replaced. If a passphrase-protected key has
  no `.pub` file, supply that file before running the action.
- **Outputs.** The public key, to add to the user's account on their git host.

### `install-system-packages` — Install System Packages

- **When to run it.** When a project needs a Debian package the image lacks and
  user-level tools cannot provide — a `-dev` library, `ffmpeg`, a database
  client.
- **What it changes.** `systemPackages` in `startos/store.json`, which restarts
  the service; the `system-packages` oneshot then installs them on this and every
  later start. Before saving, the action resolves the list with
  `apt-get install --simulate` in a temporary subcontainer and rejects it with
  apt's error if resolution fails or requires removing an installed package.
- **Cost.** A restart, and every start takes as long as `apt-get update` plus the
  install. While the list is non-empty, starting needs internet access; if apt
  fails, the oneshot fails and OpenCode does not start.
- **Repeat safety.** Repeatable. The form is prefilled with the saved list, and
  the saved list replaces the previous one. Removing a package stops installing
  it from the next start.
- **Outputs.** None.

The provider ids `ollama`, `vllm` and `llama-cpp` are reserved for these
services, so **Configure Model Providers** refuses them.

## Tasks

One task, raised by `startos/init/watchCredentials.ts`.

| Severity   | Raised when                                 | Cleared by                     |
| ---------- | ------------------------------------------- | ------------------------------ |
| `critical` | `adminPassword` is absent from `store.json` | running **Set Admin Password** |

Because it is `critical`, it blocks the service from starting and suspends the
ordinary controls until it is satisfied — this is what the user sees first, and
why nothing is reachable before a password exists. It is idempotent on its replay
key, so ordinary rebuilds do not re-raise it. It returns only if `store.json`
loses the password, and running the action again clears it.

## Health Checks

One check, the readiness probe for the `opencode` daemon.

| Check      | Probes                              | Display       | Grace period |
| ---------- | ----------------------------------- | ------------- | ------------ |
| `opencode` | a listening TCP socket on port 4096 | Web Interface | default      |

A failure means nothing is listening on the interface port. During the grace
period that is normal startup; the probe only reports a hard failure once the
server has had time to bind. A persistent failure after startup means the daemon
exited — read the service logs, where OpenCode prints its startup error, and
confirm the container's data volume is writable before concluding the process is
at fault. If the daemon never starts at all, check the `system-packages` oneshot
in the logs: an apt failure (no network, a package removed from Debian) stops
the start there; empty the list with **Install System Packages** to recover.

## Backups and Restore

The backup strategy is a **whole-volume snapshot**:
`sdk.Backups.ofVolumes('main', 'startos')`. StartOS stops the service before the
backup and restarts it afterward, so the SQLite database (including its `-wal`
and `-shm` files) is captured quiesced; no logical dump is involved. A restore
therefore reconstructs each volume by its files, not by replaying anything.

`main` and `startos` are captured whole; `mounts` is excluded, since it only
holds connected services' `public` volumes, mounted afresh at every start:

- `main` restores every session, provider credential, cloned repository, project,
  git identity and SSH key, user-level tool install,
  and OpenCode setting.
- `startos` restores the generated login password, the connected local-model
  services, and the provider CA, so a restored instance is usable with the
  password in use at backup time.

No credential has to be re-entered and no resync is required. A connected
local-model service is used again once it is installed and running; until then
its models are absent.

## Limitations and Differences

1. **Only the server and its web interface are packaged.** OpenCode's terminal
   TUI and its desktop and mobile apps are not part of this package; you drive
   sessions through the web page.
2. **The `opencode pair` pairing-link flow is not wired up.** Sign in with the
   password from the **Set Admin Password** action instead of a one-time pairing
   link or QR code.
3. **OpenCode's self-updater is disabled** in the container. The server is updated
   by updating the StartOS package, not from inside the app.
4. **The image is the package's own Debian build, not upstream's Alpine image.**
   It runs upstream's released glibc binary unchanged; see
   [Image and Container Runtime](#image-and-container-runtime).
5. **OpenCode runs as an unprivileged user.** The agent cannot install system
   packages itself; use **Install System Packages** for those.
6. **A custom vLLM model needs tool calling enabled.** OpenCode calls vLLM's
   model with tools on; a model served without `--enable-auto-tool-choice` and a
   `--tool-call-parser` rejects those requests. vLLM's presets all set both.
7. **The service opens its own outbound connections** — to model providers and to
   git repositories it clones or fetches. Those are made from the server's
   outbound route, independently of whichever address the web interface is
   published on.

---

## Quick Reference for AI Consumers

```yaml
package_id: opencode
image: Dockerfile (debian:trixie-slim + OpenCode glibc release binary)
run_user: opencode (uid 1000)
working_dir: /home/opencode/projects
architectures: [x86_64, aarch64]
subcontainers: [opencode-sub]
volumes:
  main: /home/opencode # /root symlinks here
  startos: /etc/opencode-trust # provider-trust/ only, read-only, while a CA is set
  mounts: unmounted
file_models:
  - startos/store.json
  - main/.config/opencode/opencode.json
  - startos/provider-trust/ca.pem
startos_managed_env_vars:
  - OPENCODE_PASSWORD
  - OPENCODE_DISABLE_AUTOUPDATE
  - OPENCODE_KEY_<PROVIDER_ID>
  - NODE_EXTRA_CA_CERTS
  - OPENCODE_CONFIG_CONTENT
opencode_env_vars:
  - HOME=/home/opencode
  - NPM_CONFIG_PREFIX=/home/opencode/.local
  - PIP_BREAK_SYSTEM_PACKAGES=1
  - UV_TOOL_BIN_DIR=/home/opencode/.local/bin
oneshots: [projects-dir, system-packages]
dependencies: [ollama, vllm, llama-cpp] # all optional
interfaces:
  ui: { type: ui, port: 4096 }
actions:
  - set-admin-password
  - configure-providers
  - configure-provider-ca
  - connect-local-models
  - set-up-git
  - install-system-packages
tasks:
  - { action: set-admin-password, severity: critical }
health_checks:
  - opencode
```
