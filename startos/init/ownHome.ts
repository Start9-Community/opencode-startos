import { sdk } from '../sdk'
import { giveToRunUser } from '../utils'

export const ownHome = sdk.setupOnInit(async () => {
  await giveToRunUser('')
})
