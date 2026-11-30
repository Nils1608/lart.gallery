import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "login_requests" ADD COLUMN "altcha_hash" varchar;
  CREATE INDEX "login_requests_altcha_hash_idx" ON "login_requests" USING btree ("altcha_hash");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "login_requests_altcha_hash_idx";
  ALTER TABLE "login_requests" DROP COLUMN "altcha_hash";`)
}
