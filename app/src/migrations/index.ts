import * as migration_20261129_113151_initial from './20261129_113151_initial';
import * as migration_20261129_133457_public_site from './20261129_133457_public_site';
import * as migration_20261129_142430_share_sound from './20261129_142430_share_sound';
import * as migration_20261129_155547_slug_lock from './20261129_155547_slug_lock';
import * as migration_20261129_190737_wall_default_third from './20261129_190737_wall_default_third';
import * as migration_20261130_050553_altcha_replay from './20261130_050553_altcha_replay';
import * as migration_20261130_080724_protokoll from './20261130_080724_protokoll';
import * as migration_20261130_081849_merkliste_im_konto from './20261130_081849_merkliste_im_konto';
import * as migration_20261130_084717_warteschlange from './20261130_084717_warteschlange';
import * as migration_20261130_085508_sofort_mail from './20261130_085508_sofort_mail';
import * as migration_20261130_091641_erinnerung from './20261130_091641_erinnerung';
import * as migration_20261130_161731_verkaufsabfrage from './20261130_161731_verkaufsabfrage';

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
  {
    up: migration_20261130_050553_altcha_replay.up,
    down: migration_20261130_050553_altcha_replay.down,
    name: '20261130_050553_altcha_replay',
  },
  {
    up: migration_20261130_080724_protokoll.up,
    down: migration_20261130_080724_protokoll.down,
    name: '20261130_080724_protokoll',
  },
  {
    up: migration_20261130_081849_merkliste_im_konto.up,
    down: migration_20261130_081849_merkliste_im_konto.down,
    name: '20261130_081849_merkliste_im_konto',
  },
  {
    up: migration_20261130_084717_warteschlange.up,
    down: migration_20261130_084717_warteschlange.down,
    name: '20261130_084717_warteschlange',
  },
  {
    up: migration_20261130_085508_sofort_mail.up,
    down: migration_20261130_085508_sofort_mail.down,
    name: '20261130_085508_sofort_mail',
  },
  {
    up: migration_20261130_091641_erinnerung.up,
    down: migration_20261130_091641_erinnerung.down,
    name: '20261130_091641_erinnerung',
  },
  {
    up: migration_20261130_161731_verkaufsabfrage.up,
    down: migration_20261130_161731_verkaufsabfrage.down,
    name: '20261130_161731_verkaufsabfrage'
  },
];
