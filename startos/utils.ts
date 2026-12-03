import { sdk } from './sdk'

export const uiPort = 4096

// The package OpenCode uses for any OpenAI-compatible endpoint, and the marker the
// Configure Model Providers action uses to recognize the entries it owns.
export const openAiCompatiblePackage =
  '@opencode/ai/providers/openai-compatible'

// The variable a provider's API key reaches the server in, derived from its id
// (restricted to `[a-z0-9-]` by the form, so ids never collide on one variable).
export const providerKeyEnvVar = (providerId: string) =>
  `OPENCODE_KEY_${providerId.toUpperCase().replace(/[^A-Z0-9]/g, '_')}`

export const runUser = 'opencode'
export const homeDir = '/home/opencode'
export const projectsDir = `${homeDir}/projects`

/** Presents root-owned volume files to OpenCode without changing stored ownership. */
export const homeMount = sdk.Mounts.of().mountVolume({
  volumeId: 'main',
  subpath: null,
  mountpoint: homeDir,
  readonly: false,
  idmap: [{ fromId: 0, toId: 1000 }],
})

export const aptExec = {
  user: 'root',
  cwd: '/',
  env: { DEBIAN_FRONTEND: 'noninteractive' },
}

export function aptInstallCommand(packages: string[], flags: string[] = []) {
  return [
    '/bin/sh',
    '-ec',
    'apt-get update -q && exec apt-get install -y --no-install-recommends --no-remove "$@"',
    'apt-install',
    ...flags,
    '--',
    ...packages,
  ]
}
