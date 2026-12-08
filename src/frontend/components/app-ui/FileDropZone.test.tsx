import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { FileDropZone } from "./FileDropZone";

afterEach(cleanup);

it("単一選択では複数ファイルをドロップしても先頭のファイルだけを渡す", () => {
  const onFilesSelected = vi.fn();
  render(
    <FileDropZone inputLabel="添付ファイル" onFilesSelected={onFilesSelected}>
      ファイルを追加
    </FileDropZone>,
  );
  const firstFile = new File(["first"], "first.txt");
  const secondFile = new File(["second"], "second.txt");

  fireEvent.drop(screen.getByRole("button", { name: "ファイルを追加" }), {
    dataTransfer: { types: ["Files"], files: [firstFile, secondFile] },
  });

  expect(onFilesSelected).toHaveBeenCalledExactlyOnceWith([firstFile]);
});
