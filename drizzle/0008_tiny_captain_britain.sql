CREATE TABLE "tabirun_route_images" (
	"id" serial PRIMARY KEY NOT NULL,
	"route_id" integer NOT NULL,
	"storage_path" text NOT NULL,
	"sort_order" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "tabirun_route_images_storage_path_unique" UNIQUE("storage_path")
);
--> statement-breakpoint
ALTER TABLE "tabirun_route_images" ADD CONSTRAINT "tabirun_route_images_route_id_tabirun_route_id_fk" FOREIGN KEY ("route_id") REFERENCES "public"."tabirun_route"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "route_images_route_id_sort_order_idx" ON "tabirun_route_images" USING btree ("route_id","sort_order");