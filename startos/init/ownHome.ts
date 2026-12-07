import { lchown } from 'node:fs/promises'
import { sdk } from '../sdk'
import { runUid } from '../utils'

export const ownHome = sdk.setupOnInit(async () => {
  await lchown(sdk.volumes.main.path, runUid, runUid)
})
