import { TRPCClientError } from "@trpc/client";
import { useRef, useState } from "react";
import { toast } from "sonner";
import type { AppRouter } from "~/server/api/root";
import type { RouterOutputs } from "~/trpc/react";
import { useDeleteRouteImage } from "../api/useDeleteRouteImage";
import { useRouteImagesQuery } from "../api/useRouteImagesQuery";
import { useUploadRouteImage } from "../api/useUploadRouteImage";
import { convertRouteImage } from "../lib/convertRouteImage";

type RouteImageEditorOptions = {
  routeId: number;
  initialImages: RouterOutputs["route"]["getById"]["images"];
  initialImageLimit: number;
};

type ImageOperation = { type: "upload" } | { type: "delete"; imageId: number };

/** 複数画像の確定と削除を直列化し、部分的な成功も一覧に反映する。 */
export function useRouteImageEditor({
  routeId,
  initialImages,
  initialImageLimit,
}: RouteImageEditorOptions) {
  const { data, error, refetch } = useRouteImagesQuery(routeId);
  const { uploadRouteImage } = useUploadRouteImage();
  const { deleteRouteImage } = useDeleteRouteImage(routeId);
  const [operation, setOperation] = useState<ImageOperation | null>(null);
  const operationInProgress = useRef(false);
  const images = data?.images ?? initialImages;
  const maxImagesPerRoute = data?.maxImagesPerRoute ?? initialImageLimit;
  const remaining = Math.max(0, maxImagesPerRoute - images.length);

  async function addImages(files: File[]) {
    if (operationInProgress.current || files.length === 0) return;
    if (files.length > remaining) {
      toast.error(`追加できる画像はあと${remaining}枚です。`);
      return;
    }

    operationInProgress.current = true;
    setOperation({ type: "upload" });
    let uploaded = 0;
    try {
      for (const file of files) {
        const image = await convertRouteImage(file);
        await uploadRouteImage(routeId, image);
        uploaded += 1;
      }
      toast.success(`${uploaded}枚の画像を追加しました。`);
    } catch (error) {
      const detail =
        error instanceof TRPCClientError &&
        TRPCClientError.from<AppRouter>(error).data?.code ===
          "TOO_MANY_REQUESTS"
          ? "画像の上限に達しました。"
          : "画像を追加できませんでした。画像形式を確認するか、時間をおいて再度お試しください。";
      toast.error(
        uploaded > 0 ? `${uploaded}枚を追加しました。${detail}` : detail,
      );
    } finally {
      operationInProgress.current = false;
      setOperation(null);
    }
  }

  async function removeImage(imageId: number) {
    if (operationInProgress.current) return;
    operationInProgress.current = true;
    setOperation({ type: "delete", imageId });
    try {
      await deleteRouteImage({ imageId });
      toast.success("画像を削除しました。");
    } catch {
      toast.error(
        "画像を削除できませんでした。時間をおいて再度お試しください。",
      );
    } finally {
      operationInProgress.current = false;
      setOperation(null);
    }
  }

  return {
    images,
    maxImagesPerRoute,
    remaining,
    error,
    refetch,
    isUploading: operation?.type === "upload",
    deletingId: operation?.type === "delete" ? operation.imageId : null,
    addImages,
    removeImage,
  };
}
