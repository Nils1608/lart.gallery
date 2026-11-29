import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "artists_former_slugs" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"slug" varchar
  );
  
  CREATE TABLE "_artists_v_version_former_slugs" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"slug" varchar,
  	"_uuid" varchar
  );
  
  ALTER TABLE "artists" ADD COLUMN "slug_locked" boolean;
  ALTER TABLE "_artists_v" ADD COLUMN "version_slug_locked" boolean;
  ALTER TABLE "artists_former_slugs" ADD CONSTRAINT "artists_former_slugs_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."artists"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_artists_v_version_former_slugs" ADD CONSTRAINT "_artists_v_version_former_slugs_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_artists_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "artists_former_slugs_order_idx" ON "artists_former_slugs" USING btree ("_order");
  CREATE INDEX "artists_former_slugs_parent_id_idx" ON "artists_former_slugs" USING btree ("_parent_id");
  CREATE INDEX "artists_former_slugs_slug_idx" ON "artists_former_slugs" USING btree ("slug");
  CREATE INDEX "_artists_v_version_former_slugs_order_idx" ON "_artists_v_version_former_slugs" USING btree ("_order");
  CREATE INDEX "_artists_v_version_former_slugs_parent_id_idx" ON "_artists_v_version_former_slugs" USING btree ("_parent_id");
  CREATE INDEX "_artists_v_version_former_slugs_slug_idx" ON "_artists_v_version_former_slugs" USING btree ("slug");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "artists_former_slugs" CASCADE;
  DROP TABLE "_artists_v_version_former_slugs" CASCADE;
  ALTER TABLE "artists" DROP COLUMN "slug_locked";
  ALTER TABLE "_artists_v" DROP COLUMN "version_slug_locked";`)
}
