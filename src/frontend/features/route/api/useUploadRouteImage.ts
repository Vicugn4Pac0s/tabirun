import { api } from "~/trpc/react";
import { routeImageContentTypeSchema } from "~/shared/schemas/routeImage";

const ROUTE_IMAGE_BUCKET = "route-images";

/** 署名でアップロードし、添付の確定が成功した時点でルート詳細と一覧を再取得する。 */
export function useUploadRouteImage() {
  const utils = api.useUtils();
  const { mutateAsync: createUploadUrl } =
    api.routeImage.createUploadUrl.useMutation();
  const { mutateAsync: confirm } = api.routeImage.confirm.useMutation({
    onSuccess: async (_data, input) => {
      await Promise.all([
        utils.route.getById.invalidate({ id: input.routeId }),
        utils.route.getByUser.invalidate(),
      ]);
    },
  });

  async function uploadRouteImage(routeId: number, image: Blob) {
    const contentType = routeImageContentTypeSchema.parse(image.type);
    const { StorageClient } = await import("@supabase/storage-js");
    const { path, token, storageUrl } = await createUploadUrl({
      routeId,
      contentType,
    });
    const { error } = await new StorageClient(storageUrl)
      .from(ROUTE_IMAGE_BUCKET)
      .uploadToSignedUrl(path, token, image, { contentType });
    if (error) throw error;
    await confirm({ routeId, path });
  }

  return { uploadRouteImage };
}
