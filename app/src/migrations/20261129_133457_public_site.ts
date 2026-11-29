import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "artists" ADD COLUMN "listed_as_woman" boolean;
  ALTER TABLE "artists" ADD COLUMN "is_new" boolean;
  ALTER TABLE "_artists_v" ADD COLUMN "version_listed_as_woman" boolean;
  ALTER TABLE "_artists_v" ADD COLUMN "version_is_new" boolean;
  ALTER TABLE "works_blocks_medien" ADD COLUMN "file_id" integer;
  ALTER TABLE "_works_v_blocks_medien" ADD COLUMN "file_id" integer;
  ALTER TABLE "works_blocks_medien" ADD CONSTRAINT "works_blocks_medien_file_id_documents_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."documents"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_works_v_blocks_medien" ADD CONSTRAINT "_works_v_blocks_medien_file_id_documents_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."documents"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "works_blocks_medien_file_idx" ON "works_blocks_medien" USING btree ("file_id");
  CREATE INDEX "_works_v_blocks_medien_file_idx" ON "_works_v_blocks_medien" USING btree ("file_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "works_blocks_medien" DROP CONSTRAINT "works_blocks_medien_file_id_documents_id_fk";
  
  ALTER TABLE "_works_v_blocks_medien" DROP CONSTRAINT "_works_v_blocks_medien_file_id_documents_id_fk";
  
  DROP INDEX "works_blocks_medien_file_idx";
  DROP INDEX "_works_v_blocks_medien_file_idx";
  ALTER TABLE "artists" DROP COLUMN "listed_as_woman";
  ALTER TABLE "artists" DROP COLUMN "is_new";
  ALTER TABLE "_artists_v" DROP COLUMN "version_listed_as_woman";
  ALTER TABLE "_artists_v" DROP COLUMN "version_is_new";
  ALTER TABLE "works_blocks_medien" DROP COLUMN "file_id";
  ALTER TABLE "_works_v_blocks_medien" DROP COLUMN "file_id";`)
}
