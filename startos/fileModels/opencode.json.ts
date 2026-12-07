import { type T, z } from '@start9labs/start-sdk'
import { parse, type ParseError } from 'jsonc-parser'
import { i18n } from '../i18n'
import { sdk } from '../sdk'
import { homeDir, homeMount, runUser } from '../utils'

const shape = z.looseObject({
  $schema: z.string().optional().catch(undefined),
  model: z.unknown().optional().catch(undefined),
  providers: z.record(z.string(), z.unknown()).optional().catch(undefined),
})

const configPath = `${homeDir}/.config/opencode/opencode.json`
const configCommand = [
  '/usr/bin/python3',
  '-I',
  '/usr/local/lib/opencode-config.py',
]

type ConfigSnapshot = { text: string | null; value: OpencodeConfig | null }
type ConfigFile = {
  read(): Promise<ConfigSnapshot>
  replace(previous: ConfigSnapshot, next: OpencodeConfig): Promise<void>
}

// OpenCode accepts comments and trailing commas in `opencode.json`.
function parseConfig(text: string): OpencodeConfig {
  const errors: ParseError[] = []
  const config: unknown = parse(text, errors, { allowTrailingComma: true })
  if (errors.length) {
    throw new Error(
      i18n(
        'The OpenCode configuration contains invalid JSONC. Fix opencode.json before configuring providers.',
      ),
    )
  }
  return shape.parse(config)
}

/** Only the unprivileged OpenCode subcontainer resolves the config path. */
export function withOpencodeJson<R>(
  effects: T.Effects,
  use: (file: ConfigFile) => Promise<R>,
): Promise<R> {
  return sdk.SubContainer.withTemp(
    effects,
    { imageId: 'opencode' },
    homeMount,
    'opencode-config',
    (sub) =>
      use({
        async read() {
          const { stdout } = await sub.execFail(
            [...configCommand, 'read', configPath],
            { user: runUser },
          )
          const text = JSON.parse(String(stdout)) as string | null
          return { text, value: text === null ? null : parseConfig(text) }
        },
        async replace(previous, next) {
          const text = JSON.stringify(shape.parse(next), null, 2)
          if (text === previous.text) return
          await sub.execFail([...configCommand, 'replace', configPath], {
            user: runUser,
            input: JSON.stringify([previous.text, text]),
          })
        },
      }),
  )
}

export function readOpencodeJson(effects: T.Effects) {
  return withOpencodeJson(effects, async (file) => (await file.read()).value)
}

export type OpencodeProvider = {
  name?: unknown
  package?: unknown
  settings?: unknown
  models?: unknown
}

export type OpencodeConfig = z.infer<typeof shape>
