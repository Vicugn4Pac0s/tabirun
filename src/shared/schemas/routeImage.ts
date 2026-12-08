import { z } from "zod";
import { routeIdSchema } from "./route";

const routeImageRouteSchema = z.object({
  routeId: routeIdSchema.shape.id,
});

export const routeImageContentTypeSchema = z.enum(["image/webp", "image/jpeg"]);
export type RouteImageContentType = z.infer<typeof routeImageContentTypeSchema>;

export const routeImageUploadSchema = routeImageRouteSchema.extend({
  contentType: routeImageContentTypeSchema.default("image/webp"),
});

export const routeImageConfirmSchema = routeImageRouteSchema.extend({
  path: z.string().min(1).max(512),
});

export const routeImageDeleteSchema = z.object({
  imageId: z.number().int().positive(),
});

export const routeImageReorderSchema = routeImageRouteSchema.extend({
  imageIds: z
    .array(routeImageDeleteSchema.shape.imageId)
    .min(2)
    .refine((imageIds) => new Set(imageIds).size === imageIds.length),
});
