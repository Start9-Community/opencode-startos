import * as fs from 'node:fs/promises'
import * as path from 'node:path'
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

// The Dockerfile's `opencode` user.
export const runUser = 'opencode'
export const runUid = 1000
export const homeDir = '/home/opencode'
export const projectsDir = `${homeDir}/projects`

/** Hands a `main` path, and each directory above it, to the run user. */
export async function giveToRunUser(subpath: string) {
  let current = sdk.volumes.main.path
  await fs.lchown(current, runUid, runUid)
  for (const part of subpath.split('/').filter(Boolean)) {
    current = path.join(current, part)
    await fs.lchown(current, runUid, runUid)
  }
}
