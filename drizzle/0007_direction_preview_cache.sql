CREATE TABLE "tabirun_direction_preview_cache" (
	"user_id" varchar(255) NOT NULL,
	"points_hash" varchar(64) NOT NULL,
	"encoded_polyline" text NOT NULL,
	"distance_meters" integer NOT NULL,
	"duration" text NOT NULL,
	"direction_source" varchar(20) NOT NULL,
	"direction_calculated_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "tabirun_direction_preview_cache_user_id_points_hash_pk" PRIMARY KEY("user_id","points_hash")
);
--> statement-breakpoint
ALTER TABLE "tabirun_direction_preview_cache" ADD CONSTRAINT "tabirun_direction_preview_cache_user_id_tabirun_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."tabirun_user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "direction_preview_cache_expires_at_idx" ON "tabirun_direction_preview_cache" USING btree ("expires_at");