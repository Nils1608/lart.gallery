import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "artists" ADD COLUMN "logo_id" integer;
  ALTER TABLE "_artists_v" ADD COLUMN "version_logo_id" integer;
  ALTER TABLE "artists" ADD CONSTRAINT "artists_logo_id_media_id_fk" FOREIGN KEY ("logo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_artists_v" ADD CONSTRAINT "_artists_v_version_logo_id_media_id_fk" FOREIGN KEY ("version_logo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "artists_logo_idx" ON "artists" USING btree ("logo_id");
  CREATE INDEX "_artists_v_version_version_logo_idx" ON "_artists_v" USING btree ("version_logo_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "artists" DROP CONSTRAINT "artists_logo_id_media_id_fk";
  
  ALTER TABLE "_artists_v" DROP CONSTRAINT "_artists_v_version_logo_id_media_id_fk";
  
  DROP INDEX "artists_logo_idx";
  DROP INDEX "_artists_v_version_version_logo_idx";
  ALTER TABLE "artists" DROP COLUMN "logo_id";
  ALTER TABLE "_artists_v" DROP COLUMN "version_logo_id";`)
}
