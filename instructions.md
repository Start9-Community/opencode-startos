# OpenCode

## Documentation

- [Web interface](https://opencode.ai/docs/cli/web/) ([markdown](https://opencode.ai/docs/cli/web.md)) — the browser interface, the server address and password, and how to reach the server.
- [Providers](https://opencode.ai/docs/providers/) ([markdown](https://opencode.ai/docs/providers.md)) — connecting the model provider you want OpenCode to use.
- [Configuration](https://opencode.ai/docs/config/) ([markdown](https://opencode.ai/docs/config.md)) — the OpenCode configuration file and its options.
- [Agents](https://opencode.ai/docs/agents/) ([markdown](https://opencode.ai/docs/agents.md)) — the built-in agents and how to add your own.

## What you get on StartOS

This package runs the OpenCode server and its web interface as a service on your
StartOS server. You use it from a browser:

- It exposes one **Web Interface** that serves both the OpenCode web app and its
  HTTP API.
- Everything OpenCode keeps — sessions, provider credentials, cloned
  repositories, and the projects you open — is stored on your server, in the
  service's data volume, and is included in backups.
- The web interface is protected by a password the package generates for you.
  There is no default password and none is written into any documentation.

## Getting set up

1. On install, the service shows a task: **Set the admin password before signing
   in**. Run the **Set Admin Password** action and copy the password it returns.
   The username is always `opencode`.
2. Open the **Web Interface** from the service's Interfaces tab.
3. On the **Connect to a server** screen, click **Use password**. The server
   address is already filled in — leave it as it is — paste the password, and
   click **Connect**.
4. Choose a model. Out of the box OpenCode uses a free model hosted by OpenCode,
   so your prompts and code are sent to OpenCode's servers. To use a hosted
   provider instead, open **Settings → Providers** in the web app and connect it
   (an API key, or your OpenCode Console account). To keep everything on your
   server, install Ollama, vLLM, or llama.cpp from the Start9 registry and run
   **Connect Local Models** — see
   [Using models on this server](#using-models-on-this-server). For any other
   OpenAI-compatible endpoint, run **Configure Model Providers**; see
   [Connecting a model provider](#connecting-a-model-provider).
5. Start working. Click **+** for a new session — it opens in your **projects**
   folder — and ask the agent to clone a repository or create a new project
   there, for example _“Clone https://github.com/you/app and run its tests.”_
   Once a project folder exists, open it with **Add project** so its sessions are
   grouped under it. Keep your work inside your home folder (`~`, where
   **projects** lives); anything outside it is lost when the service restarts.
6. To push changes, or to clone private repositories over SSH, run **Set Up
   Git** — see [Git](#git).

## Using OpenCode

The web app is the whole interface: start a session, point it at a project, and
chat with the agent. The agent edits files, runs commands, and uses tools in the
project folder you opened.

### The web interface

Open the **Web Interface** address in any browser on your network and sign in.
Once signed in, a browser remembers the connection; you can add more projects,
open past sessions, and change settings from the sidebar. The same address also
serves the HTTP API under `/api/*`, if you want to drive the server from your own
scripts.

### Where your files live

Your home folder, `~`, is kept across restarts and updates and is included in
backups. New sessions start in `~/projects`, and the **Add project** picker opens
there. OpenCode's built-in terminal (the **Toggle terminal** command in a session)
opens a shell there too.

### Tools the agent can use

Git, Python 3 (with pip, venv, pipx, and uv), Node.js and npm, a C/C++ compiler
and make, curl, jq, and ripgrep are built in. The agent can add more on its
own without any setup, and those stay installed:

- `npm install -g …`, `pip install …`, `uv tool install …`, `pipx install …`
- language toolchains installed into your home folder, such as rustup or a Go
  download

The agent cannot install system packages with `apt-get`. When a project needs
one — a `-dev` library, `ffmpeg`, a database client — run **Install System
Packages**, add the Debian package names, and save. OpenCode restarts and
installs them, and does so again on every start, so starting takes longer and
needs an internet connection while any are listed. Remove a package from the
list to stop installing it.

### Git

Run **Set Up Git** and enter the name and email your commits should carry. The
first time, it also creates an SSH key for this server and shows its public key.
Add that key to your account on your git host — on GitHub, **Settings → SSH and
GPG keys → New SSH key** — and clone with the SSH address (`git@github.com:you/app.git`).
Running the action again changes the name or email and shows the same key.

### Using models on this server

Install **Ollama**, **vLLM**, or **llama.cpp** on this server and give it a
model the way its own instructions describe. Then run **Connect Local Models**
in OpenCode, check the services to connect, and save. OpenCode restarts, and
their models appear in its model list:

- **Ollama** — every model you have pulled, kept up to date as you pull more.
- **vLLM** — the model vLLM is serving. Change it with vLLM's **Set Model**, and
  OpenCode follows.
- **llama.cpp** — one entry, **llama.cpp**, which uses whatever model
  llama.cpp's **Set Model** chose.

A service has to be running for its models to work. Run **Connect Local
Models** again and uncheck a service to disconnect it. Your prompts and code
stay on your server.

If an existing provider uses the id `ollama`, `vllm`, or `llama-cpp`, rename
or remove it before connecting that local service. For a provider added with
**Configure Model Providers**, change its **ID** there and save first. A
provider configured directly in `opencode.json` must be changed there.

### Connecting a model provider

Hosted providers connect inside the web app, under **Settings → Providers**. The
**Configure Model Providers** action is for an OpenAI-compatible endpoint the
app's catalog has no entry for — a vLLM, LM Studio, or Ollama server elsewhere
on your network. Run it from StartOS; each entry asks for:

- **ID** — a short name used to identify the provider (`lab`). Lowercase
  letters, digits, and dashes. `ollama`, `vllm`, and `llama-cpp` are reserved
  for **Connect Local Models**.
- **Name** — how the provider appears in OpenCode's model list (`Lab vLLM`).
- **Base URL** — the endpoint's API root, including `/v1`, for example
  `http://192.168.1.50:8000/v1`.
- **API Key** — only if the endpoint checks one. Leave it blank for a local
  server that accepts any request. It is kept on the StartOS side and is never
  written into the configuration file.
- **Models** — one entry per model ID the endpoint serves, for example
  `glm-5.3`. If you are not sure of the exact IDs, the endpoint lists them under
  `/v1/models`.
- **Default** — turn this on to make the first model in the list the one new
  sessions start on.

Save, and the models are available in the web app right away — refresh the page
if the picker still looks empty.

Run the action again to change an endpoint or add another provider, and delete a
provider by removing its entry from the list. The API key of a provider you have
already configured is filled in when the form opens, so leave it as it is unless
you are replacing it. OpenAI-compatible endpoints you configured by hand are
also listed, with their API key — or the `{env:…}` or `{file:…}` reference that
supplies it — filled in. Providers connected in the web app are not affected. If
an ID is already in use outside this list, choose a different ID. Existing model
aliases keep their upstream IDs when you save again, and turning off every
**Default** toggle leaves no default model.

### Private HTTPS providers

Open **Configure Provider CA** and paste the public PEM certificate of the CA
that signed the provider endpoint. Saving a new CA restarts OpenCode. Reopen
the action to replace it, or clear the field to remove trust. The CA applies to
outbound OpenCode TLS connections and is included in the service backup.
Use the hostname or IP listed in the server certificate.

### Changing the password

Run **Set Admin Password** again at any time to generate a new password. The
service restarts with it, and any browser already signed in has to sign in again
with the new one.

### Backups

The service's data volume, and the generated password, are included in StartOS
backups. A restore brings your sessions, projects, provider credentials, and
login password back as they were.

## Limitations

- **Sign-in uses the password, not a pairing link.** Upstream's `opencode pair`
  command, which prints a one-time link and QR code, is not exposed here; use the
  password from the **Set Admin Password** action instead.
- **The server does not update itself.** OpenCode's in-app update check is turned
  off; update the service by updating this package in StartOS.

### If you publish the interface through a tunnel

OpenCode opens its own connections out — to the model provider you configure and
to any git repository it clones or fetches. If you publish the web interface
through a tunnel to keep your home IP private, send the service's outbound
traffic through that tunnel too, or those providers and git hosts will see your
home IP address even though your browser sessions do not.
