import { protectedProcedure } from "~/server/api/procedure";
import { createTRPCRouter } from "~/server/api/trpc";
import {
  confirmRouteImage,
  createRouteImageUpload,
  deleteRouteImage,
  reorderRouteImages,
} from "~/server/features/route/images/service";
import {
  routeImageConfirmSchema,
  routeImageDeleteSchema,
  routeImageReorderSchema,
  routeImageUploadSchema,
} from "~/shared/schemas/routeImage";

export const routeImageRouter = createTRPCRouter({
  createUploadUrl: protectedProcedure
    .input(routeImageUploadSchema)
    .mutation(({ ctx, input }) =>
      createRouteImageUpload(
        ctx.db,
        ctx.session.user.id,
        input.routeId,
        input.contentType,
      ),
    ),
  confirm: protectedProcedure
    .input(routeImageConfirmSchema)
    .mutation(({ ctx, input }) =>
      confirmRouteImage(ctx.db, ctx.session.user.id, input.routeId, input.path),
    ),
  delete: protectedProcedure
    .input(routeImageDeleteSchema)
    .mutation(({ ctx, input }) =>
      deleteRouteImage(ctx.db, ctx.session.user.id, input.imageId),
    ),
  reorder: protectedProcedure
    .input(routeImageReorderSchema)
    .mutation(({ ctx, input }) =>
      reorderRouteImages(
        ctx.db,
        ctx.session.user.id,
        input.routeId,
        input.imageIds,
      ),
    ),
});
