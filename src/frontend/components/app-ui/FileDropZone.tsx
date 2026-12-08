"use client";

import { LoaderCircle } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { Button } from "~/frontend/components/ui/button";

type FileDropZoneProps = {
  inputLabel: string;
  accept?: string;
  multiple?: boolean;
  disabled?: boolean;
  loading?: boolean;
  onFilesSelected: (files: File[]) => void;
  children: ReactNode;
};

const loadingLabel = "追加中…";

/** ドロップまたはファイル選択で受け取ったファイルを呼び出し側へ渡す。
 * accept はファイル選択時の絞り込みに使い、受け取ったファイルの検証は呼び出し側で行う。
 */
export function FileDropZone({
  inputLabel,
  accept,
  multiple = false,
  disabled = false,
  loading = false,
  onFilesSelected,
  children,
}: FileDropZoneProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const isDisabled = disabled || loading;

  function selectFiles(fileList: FileList | null) {
    if (isDisabled || !fileList?.length) return;
    const files = Array.from(fileList);
    onFilesSelected(multiple ? files : files.slice(0, 1));
  }

  return (
    <div
      data-dragging={isDraggingFiles && !isDisabled}
      className="relative min-h-24 rounded-md border border-dashed border-input data-[dragging=true]:border-primary data-[dragging=true]:bg-accent"
      onDragEnter={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        // 子要素をまたぐときにも dragenter / dragleave が発生する。
        dragDepth.current += 1;
        setIsDraggingFiles(true);
      }}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = isDisabled ? "none" : "copy";
      }}
      onDragLeave={() => {
        dragDepth.current = Math.max(0, dragDepth.current - 1);
        if (dragDepth.current === 0) setIsDraggingFiles(false);
      }}
      onDrop={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        dragDepth.current = 0;
        setIsDraggingFiles(false);
        selectFiles(event.dataTransfer.files);
      }}
    >
      <Button
        type="button"
        variant="ghost"
        className="absolute inset-1.5 h-auto flex-col"
        disabled={isDisabled}
        onClick={() => fileInput.current?.click()}
      >
        <span className="flex items-center gap-2">
          {loading ? (
            <>
              <LoaderCircle
                aria-hidden="true"
                className="motion-safe:animate-spin"
              />
              {loadingLabel}
            </>
          ) : (
            children
          )}
        </span>
        {!loading && (
          <span
            aria-hidden="true"
            className="hidden whitespace-normal text-center text-xs text-muted-foreground [@media(any-pointer:fine)]:block"
          >
            ここにファイルをドラッグ＆ドロップ
          </span>
        )}
      </Button>
      <p role="status" className="sr-only">
        {loading ? loadingLabel : ""}
      </p>
      <input
        ref={fileInput}
        type="file"
        aria-label={inputLabel}
        accept={accept}
        multiple={multiple}
        hidden
        disabled={isDisabled}
        onChange={(event) => {
          selectFiles(event.currentTarget.files);
          event.currentTarget.value = "";
        }}
      />
    </div>
  );
}
