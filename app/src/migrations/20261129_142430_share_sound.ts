import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "works_blocks_medien" ADD COLUMN "with_sound" boolean DEFAULT true;
  ALTER TABLE "_works_v_blocks_medien" ADD COLUMN "with_sound" boolean DEFAULT true;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "works_blocks_medien" DROP COLUMN "with_sound";
  ALTER TABLE "_works_v_blocks_medien" DROP COLUMN "with_sound";`)
}
