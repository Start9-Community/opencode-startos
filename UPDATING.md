# Updating the upstream version

The package builds its own Debian image (`./Dockerfile`) around OpenCode's
official glibc release binary, downloaded from the upstream GitHub release. The
pin is the Dockerfile's `OPENCODE_VERSION` build argument plus one SHA-256 per
architecture (`OPENCODE_SHA256_AMD64`, `OPENCODE_SHA256_ARM64`);
`startos/manifest/index.ts` only says `source: { dockerBuild: {} }`.

## Determining the upstream version

List the releases and take the newest `v2.x` tag:

```bash
curl -s 'https://api.github.com/repos/anomalyco/opencode/releases?per_page=15' \
  | jq -r '[.[] | select(.prerelease == false) | .tag_name] | .[]'
```

Do not use `.../releases/latest`: this repository marks the current `v2.x` line as
newer than what that endpoint returns, so it still reports the `v1.19.x` series.

Read the two checksums from the release's `SHA256SUMS`, using the glibc assets
(not `-musl`, not `-baseline`; the `x64` asset is already a baseline build):

```bash
curl -sL https://github.com/anomalyco/opencode/releases/download/v<version>/SHA256SUMS \
  | grep -E 'opencode-linux-(x64|arm64)\.tar\.gz'
```

## Applying the bump

1. In `./Dockerfile`, set `OPENCODE_VERSION` to the new version (no leading `v`)
   and both `OPENCODE_SHA256_*` arguments to the checksums above. The build runs
   `opencode --version` and fails on a checksum mismatch.

2. Bump the package version in `startos/versions/current.ts` to match, and add
   release notes — see the Versions page of the packaging guide
   (<https://docs.start9.com/packaging/versions.html>) for that procedure.

3. Re-verify on a StartOS box: the service starts, the web interface loads and
   accepts the password, and a session can clone a repository into `~/projects`.

The `debian:trixie-slim` and `ghcr.io/astral-sh/uv` digests are pinned
separately; refreshing them is independent of an OpenCode bump.
