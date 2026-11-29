import * as migration_20261129_113151_initial from './20261129_113151_initial'
import * as migration_20261129_133457_public_site from './20261129_133457_public_site'
import * as migration_20261129_142430_share_sound from './20261129_142430_share_sound'
import * as migration_20261129_155547_slug_lock from './20261129_155547_slug_lock'
import * as migration_20261129_190737_wall_default_third from './20261129_190737_wall_default_third'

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
  {
    up: migration_20261129_142430_share_sound.up,
    down: migration_20261129_142430_share_sound.down,
    name: '20261129_142430_share_sound',
  },
  {
    up: migration_20261129_155547_slug_lock.up,
    down: migration_20261129_155547_slug_lock.down,
    name: '20261129_155547_slug_lock',
  },
  {
    up: migration_20261129_190737_wall_default_third.up,
    down: migration_20261129_190737_wall_default_third.down,
    name: '20261129_190737_wall_default_third',
  },
]
