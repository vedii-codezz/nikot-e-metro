CREATE TYPE "public"."data_status" AS ENUM('operational', 'under_construction', 'planned', 'closed');--> statement-breakpoint
CREATE TYPE "public"."landmark_category" AS ENUM('transport_hub', 'hospital', 'college_university', 'tourist_sight', 'mall_market');--> statement-breakpoint
CREATE TABLE "connections" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "connections_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"line_id" text NOT NULL,
	"from_station_id" text NOT NULL,
	"to_station_id" text NOT NULL,
	"bidirectional" boolean DEFAULT true NOT NULL,
	"travel_time_s" integer,
	"status" "data_status" NOT NULL,
	"verified" boolean DEFAULT false NOT NULL,
	"source_url" text,
	"verified_at" date,
	CONSTRAINT "connection_not_self" CHECK ("connections"."from_station_id" <> "connections"."to_station_id"),
	CONSTRAINT "connection_verified_has_source" CHECK (NOT "connections"."verified" OR ("connections"."source_url" IS NOT NULL AND "connections"."verified_at" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "interchanges" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "interchanges_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"from_station_id" text NOT NULL,
	"from_line_id" text NOT NULL,
	"to_station_id" text NOT NULL,
	"to_line_id" text NOT NULL,
	"walk_distance_m" integer,
	"notes_en" text,
	"notes_bn" text,
	"status" "data_status" NOT NULL,
	"verified" boolean DEFAULT false NOT NULL,
	"source_url" text,
	"verified_at" date,
	CONSTRAINT "interchange_diff_line" CHECK ("interchanges"."from_line_id" <> "interchanges"."to_line_id"),
	CONSTRAINT "interchange_verified_has_source" CHECK (NOT "interchanges"."verified" OR ("interchanges"."source_url" IS NOT NULL AND "interchanges"."verified_at" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "landmarks" (
	"id" text PRIMARY KEY NOT NULL,
	"name_en" text NOT NULL,
	"name_bn" text NOT NULL,
	"aliases" text[] DEFAULT '{}' NOT NULL,
	"category" "landmark_category" NOT NULL,
	"lat" double precision NOT NULL,
	"lon" double precision NOT NULL,
	"osm_id" text,
	"source_url" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lines" (
	"id" text PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"name_en" text NOT NULL,
	"name_bn" text NOT NULL,
	"color_hex" text NOT NULL,
	"status" "data_status" NOT NULL,
	"verified" boolean DEFAULT false NOT NULL,
	"source_url" text,
	"verified_at" date,
	CONSTRAINT "lines_code_unique" UNIQUE("code"),
	CONSTRAINT "line_verified_has_source" CHECK (NOT "lines"."verified" OR ("lines"."source_url" IS NOT NULL AND "lines"."verified_at" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "station_entrances" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "station_entrances_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"station_id" text NOT NULL,
	"label" text,
	"name_en" text,
	"name_bn" text,
	"is_main" boolean DEFAULT false NOT NULL,
	"lat" double precision NOT NULL,
	"lon" double precision NOT NULL,
	"osm_id" text,
	"status" "data_status" NOT NULL,
	"verified" boolean DEFAULT false NOT NULL,
	"source_url" text,
	"verified_at" date,
	CONSTRAINT "entrance_verified_has_source" CHECK (NOT "station_entrances"."verified" OR ("station_entrances"."source_url" IS NOT NULL AND "station_entrances"."verified_at" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "station_lines" (
	"station_id" text NOT NULL,
	"line_id" text NOT NULL,
	"seq" smallint NOT NULL,
	"station_code" text,
	CONSTRAINT "station_lines_station_id_line_id_pk" PRIMARY KEY("station_id","line_id")
);
--> statement-breakpoint
CREATE TABLE "stations" (
	"id" text PRIMARY KEY NOT NULL,
	"name_en" text NOT NULL,
	"name_bn" text NOT NULL,
	"aliases" text[] DEFAULT '{}' NOT NULL,
	"lat" double precision NOT NULL,
	"lon" double precision NOT NULL,
	"platform_lat" double precision,
	"platform_lon" double precision,
	"osm_id" text,
	"status" "data_status" NOT NULL,
	"verified" boolean DEFAULT false NOT NULL,
	"source_url" text,
	"verified_at" date,
	CONSTRAINT "station_verified_has_source" CHECK (NOT "stations"."verified" OR ("stations"."source_url" IS NOT NULL AND "stations"."verified_at" IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "connections" ADD CONSTRAINT "connections_line_id_lines_id_fk" FOREIGN KEY ("line_id") REFERENCES "public"."lines"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "connections" ADD CONSTRAINT "connections_from_station_id_stations_id_fk" FOREIGN KEY ("from_station_id") REFERENCES "public"."stations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "connections" ADD CONSTRAINT "connections_to_station_id_stations_id_fk" FOREIGN KEY ("to_station_id") REFERENCES "public"."stations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "interchanges" ADD CONSTRAINT "interchanges_from_station_id_stations_id_fk" FOREIGN KEY ("from_station_id") REFERENCES "public"."stations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "interchanges" ADD CONSTRAINT "interchanges_from_line_id_lines_id_fk" FOREIGN KEY ("from_line_id") REFERENCES "public"."lines"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "interchanges" ADD CONSTRAINT "interchanges_to_station_id_stations_id_fk" FOREIGN KEY ("to_station_id") REFERENCES "public"."stations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "interchanges" ADD CONSTRAINT "interchanges_to_line_id_lines_id_fk" FOREIGN KEY ("to_line_id") REFERENCES "public"."lines"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "station_entrances" ADD CONSTRAINT "station_entrances_station_id_stations_id_fk" FOREIGN KEY ("station_id") REFERENCES "public"."stations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "station_lines" ADD CONSTRAINT "station_lines_station_id_stations_id_fk" FOREIGN KEY ("station_id") REFERENCES "public"."stations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "station_lines" ADD CONSTRAINT "station_lines_line_id_lines_id_fk" FOREIGN KEY ("line_id") REFERENCES "public"."lines"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "connections_uq" ON "connections" USING btree ("line_id","from_station_id","to_station_id");--> statement-breakpoint
CREATE INDEX "connections_routing_idx" ON "connections" USING btree ("status","verified");--> statement-breakpoint
CREATE UNIQUE INDEX "interchanges_uq" ON "interchanges" USING btree ("from_station_id","from_line_id","to_station_id","to_line_id");--> statement-breakpoint
CREATE INDEX "landmarks_name_en_trgm" ON "landmarks" USING gin ("name_en" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "landmarks_name_bn_trgm" ON "landmarks" USING gin ("name_bn" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "station_entrances_station_idx" ON "station_entrances" USING btree ("station_id");--> statement-breakpoint
CREATE UNIQUE INDEX "station_entrances_osm_uq" ON "station_entrances" USING btree ("osm_id");--> statement-breakpoint
CREATE UNIQUE INDEX "station_lines_line_seq_uq" ON "station_lines" USING btree ("line_id","seq");--> statement-breakpoint
CREATE INDEX "stations_status_idx" ON "stations" USING btree ("status","verified");--> statement-breakpoint
CREATE INDEX "stations_name_en_trgm" ON "stations" USING gin ("name_en" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "stations_name_bn_trgm" ON "stations" USING gin ("name_bn" gin_trgm_ops);