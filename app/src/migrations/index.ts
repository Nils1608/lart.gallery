import * as migration_20261129_113151_initial from './20261129_113151_initial'
import * as migration_20261129_133457_public_site from './20261129_133457_public_site'

export const migrations = [
  {
    up: migration_20261129_113151_initial.up,
    down: migration_20261129_113151_initial.down,
    name: '20261129_113151_initial',
  },
  {
    up: migration_20261129_133457_public_site.up,
    down: migration_20261129_133457_public_site.down,
    name: '20261129_133457_public_site',
  },
]
