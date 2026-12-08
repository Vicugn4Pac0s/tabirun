import { TRPCClientError } from "@trpc/client";
import { useRef, useState } from "react";
import { toast } from "sonner";
import type { AppRouter } from "~/server/api/root";
import { useDeleteRouteImage } from "../api/useDeleteRouteImage";
import { useReorderRouteImages } from "../api/useReorderRouteImages";
import { useUploadRouteImage } from "../api/useUploadRouteImage";
import { convertRouteImage } from "../lib/convertRouteImage";

type ImageOperation =
  | { type: "upload" }
  | { type: "delete"; imageId: number }
  | { type: "reorder" };

/** 画像の追加・削除・並び替えを直列化し、追加の部分的な成功も一覧に反映する。 */
export function useRouteImageActions(routeId: number) {
  const { uploadRouteImage } = useUploadRouteImage();
  const { deleteRouteImage } = useDeleteRouteImage(routeId);
  const { reorderRouteImages } = useReorderRouteImages();
  const [operation, setOperation] = useState<ImageOperation | null>(null);
  const operationInProgress = useRef(false);

  async function addImages(files: File[], remaining: number) {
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

  async function moveImage(imageIds: number[], index: number, offset: -1 | 1) {
    const nextIndex = index + offset;
    const currentId = imageIds[index];
    const adjacentId = imageIds[nextIndex];
    if (
      operationInProgress.current ||
      currentId === undefined ||
      adjacentId === undefined
    ) {
      return;
    }

    const reordered = [...imageIds];
    reordered[index] = adjacentId;
    reordered[nextIndex] = currentId;
    operationInProgress.current = true;
    setOperation({ type: "reorder" });
    try {
      await reorderRouteImages({ routeId, imageIds: reordered });
      toast.success("画像の順番を変更しました。");
    } catch {
      toast.error("画像の順番を変更できませんでした。再度お試しください。");
    } finally {
      operationInProgress.current = false;
      setOperation(null);
    }
  }

  return {
    isUploading: operation?.type === "upload",
    deletingId: operation?.type === "delete" ? operation.imageId : null,
    isReordering: operation?.type === "reorder",
    addImages,
    removeImage,
    moveImage,
  };
}
