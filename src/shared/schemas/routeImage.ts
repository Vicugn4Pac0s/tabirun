import { z } from "zod";
import { routeIdSchema } from "./route";

export const routeImageUploadSchema = z.object({
  routeId: routeIdSchema.shape.id,
});

export const routeImageConfirmSchema = routeImageUploadSchema.extend({
  path: z.string().min(1).max(512),
});

export const routeImageDeleteSchema = z.object({
  imageId: z.number().int().positive(),
});
