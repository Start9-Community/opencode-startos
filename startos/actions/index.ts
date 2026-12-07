import { configureProviderCa } from './configureProviderCa'
import { sdk } from '../sdk'
import { configureProviders } from './configureProviders'
import { connectLocalModels } from './connectLocalModels'
import { installSystemPackages } from './installSystemPackages'
import { setAdminPassword } from './setAdminPassword'
import { setUpGit } from './setUpGit'

export const actions = sdk.Actions.of()
  .addAction(setAdminPassword)
  .addAction(configureProviders)
  .addAction(configureProviderCa)
  .addAction(connectLocalModels)
  .addAction(setUpGit)
  .addAction(installSystemPackages)
