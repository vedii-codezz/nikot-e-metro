CREATE TABLE "line_geometries" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "line_geometries_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"line_id" text NOT NULL,
	"part" smallint NOT NULL,
	"coordinates" jsonb NOT NULL,
	"osm_ref" text,
	"status" "data_status" NOT NULL,
	"verified" boolean DEFAULT false NOT NULL,
	"source_url" text,
	"verified_at" date,
	CONSTRAINT "line_geometry_verified_has_source" CHECK (NOT "line_geometries"."verified" OR ("line_geometries"."source_url" IS NOT NULL AND "line_geometries"."verified_at" IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "line_geometries" ADD CONSTRAINT "line_geometries_line_id_lines_id_fk" FOREIGN KEY ("line_id") REFERENCES "public"."lines"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "line_geometries_uq" ON "line_geometries" USING btree ("line_id","part");