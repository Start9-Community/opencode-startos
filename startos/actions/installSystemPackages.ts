import { storeJson } from '../fileModels/store.json'
import { i18n } from '../i18n'
import { sdk } from '../sdk'

const { InputSpec, List, Value } = sdk

export const installSystemPackages = sdk.Action.withInput(
  // id
  'install-system-packages',

  // metadata
  {
    name: i18n('Install System Packages'),
    description: i18n(
      'Choose Debian packages OpenCode needs that user-level tools cannot install, such as libpq-dev or ffmpeg. They are installed each time the service starts.',
    ),
    warning: null,
    allowedStatuses: 'any',
    group: null,
    visibility: 'enabled',
  },

  // input spec
  InputSpec.of({
    packages: Value.list(
      List.text(
        {
          name: i18n('Packages'),
          description: i18n(
            'Debian package names, one per entry. Remove an entry to stop installing it.',
          ),
        },
        {
          placeholder: 'ffmpeg',
          patterns: [
            {
              regex: '[a-z0-9][a-z0-9+.-]+',
              description: i18n(
                'A Debian package name: lowercase letters, digits, and + . -',
              ),
            },
          ],
        },
      ),
    ),
  }),

  // prefill
  async ({ effects }) => ({
    packages: (await storeJson.read((s) => s.systemPackages).once()) ?? [],
  }),

  // execution
  async ({ effects, input }) => {
    const packages = [...new Set(input.packages)]
    if (packages.length) {
      await sdk.SubContainer.withTemp(
        effects,
        { imageId: 'opencode' },
        null,
        'check-system-packages',
        async (sub) => {
          const res = await sub.exec(
            [
              'sh',
              '-c',
              'apt-get update -qq && apt-get install -s -qq --no-install-recommends -- "$@" >/dev/null',
              'sh',
              ...packages,
            ],
            { user: 'root', timeout: 300_000 },
          )
          if (res.exitCode !== 0) {
            throw new Error(
              i18n('These packages cannot be installed: ${error}', {
                error: String(res.stderr)
                  .trim()
                  .split('\n')
                  .slice(-3)
                  .join(' '),
              }),
            )
          }
        },
      )
    }
    await storeJson.merge(effects, { systemPackages: packages })
    return {
      version: '1',
      title: i18n('Install System Packages'),
      message: i18n(
        'Saved. OpenCode restarts and installs the packages before it starts; while any are listed, starting needs an internet connection.',
      ),
      result: null,
    }
  },
)
