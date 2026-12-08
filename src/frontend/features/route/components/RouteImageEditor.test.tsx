import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RouteImageEditor } from "./RouteImageEditor";

vi.mock("embla-carousel-react", () => ({
  default: () => [() => undefined, undefined],
}));

const mocks = vi.hoisted(() => ({
  uploadRouteImage: vi.fn(),
  deleteRouteImage: vi.fn(),
  reorderRouteImages: vi.fn(),
  useRouteImagesQuery: vi.fn(),
  convertRouteImage: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("../api/useUploadRouteImage", () => ({
  useUploadRouteImage: () => ({ uploadRouteImage: mocks.uploadRouteImage }),
}));
vi.mock("../api/useDeleteRouteImage", () => ({
  useDeleteRouteImage: () => ({ deleteRouteImage: mocks.deleteRouteImage }),
}));
vi.mock("../api/useReorderRouteImages", () => ({
  useReorderRouteImages: () => ({
    reorderRouteImages: mocks.reorderRouteImages,
  }),
}));
vi.mock("../api/useRouteImagesQuery", () => ({
  useRouteImagesQuery: mocks.useRouteImagesQuery,
}));
vi.mock("../lib/convertRouteImage", () => ({
  convertRouteImage: mocks.convertRouteImage,
}));
vi.mock("sonner", () => ({
  toast: { error: mocks.toastError, success: vi.fn() },
}));

const emptyEditor = { routeId: 1, initialImages: [], initialImageLimit: 10 };
const webp = new Blob(["converted"], { type: "image/webp" });
const photo = new File(["original"], "photo.png", { type: "image/png" });
const firstImage = {
  id: 42,
  sortOrder: 0,
  url: "https://example.test/first.webp",
};
const secondImage = {
  id: 43,
  sortOrder: 1,
  url: "https://example.test/second.webp",
};
const editorWithImages = {
  ...emptyEditor,
  initialImages: [firstImage, secondImage],
};

beforeEach(() => {
  vi.resetAllMocks();
  mocks.useRouteImagesQuery.mockReturnValue({ data: undefined, error: null });
  mocks.convertRouteImage.mockResolvedValue(webp);
});
afterEach(cleanup);

describe("RouteImageEditor", () => {
  it("空の状態からキーボードで画像選択を開ける", async () => {
    const user = userEvent.setup();
    render(<RouteImageEditor {...emptyEditor} disabled={false} />);
    expect(screen.queryByRole("listitem")).toBeNull();

    const input = screen.getByLabelText("追加するルート画像");
    const openPicker = vi.fn();
    input.addEventListener("click", openPicker);
    await user.tab();
    expect(screen.getByRole("button", { name: "画像を追加" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(openPicker).toHaveBeenCalledOnce();
  });

  it("ファイルをドラッグすると領域を強調し、複数画像を追加できる", async () => {
    render(<RouteImageEditor {...emptyEditor} disabled={false} />);
    const button = screen.getByRole("button", { name: "画像を追加" });
    const dropArea = button.parentElement;
    const secondPhoto = new File(["second"], "second.png", {
      type: "image/png",
    });
    const dataTransfer = { types: ["Files"], files: [photo, secondPhoto] };

    fireEvent.dragEnter(button, { dataTransfer });
    expect(dropArea).toHaveAttribute("data-dragging", "true");
    fireEvent.dragLeave(button, { dataTransfer });
    expect(dropArea).toHaveAttribute("data-dragging", "false");

    fireEvent.dragEnter(button, { dataTransfer });
    expect(fireEvent.dragOver(button, { dataTransfer })).toBe(false);
    expect(fireEvent.drop(button, { dataTransfer })).toBe(false);
    expect(dropArea).toHaveAttribute("data-dragging", "false");
    await waitFor(() =>
      expect(mocks.uploadRouteImage).toHaveBeenCalledTimes(2),
    );
    expect(mocks.convertRouteImage).toHaveBeenNthCalledWith(1, photo);
    expect(mocks.convertRouteImage).toHaveBeenNthCalledWith(2, secondPhoto);
  });

  it("処理中は追加を無効にし、変換後のWebPをアップロードに渡す", async () => {
    let finishUpload: (() => void) | undefined;
    mocks.uploadRouteImage.mockReturnValue(
      new Promise<void>((resolve) => {
        finishUpload = resolve;
      }),
    );
    render(<RouteImageEditor {...emptyEditor} disabled={false} />);
    fireEvent.change(screen.getByLabelText("追加するルート画像"), {
      target: { files: [photo] },
    });

    const uploadingButton = await screen.findByRole("button", {
      name: "追加中…",
    });
    expect(uploadingButton).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent("追加中…");
    fireEvent.drop(uploadingButton, {
      dataTransfer: { types: ["Files"], files: [photo] },
    });
    await waitFor(() =>
      expect(mocks.uploadRouteImage).toHaveBeenCalledWith(1, webp),
    );
    expect(mocks.convertRouteImage).toHaveBeenCalledWith(photo);
    finishUpload?.();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "画像を追加" })).toBeEnabled(),
    );
    expect(mocks.uploadRouteImage).toHaveBeenCalledOnce();
  });

  it("上限に達すると画像一覧の上にある追加ボタンが消え、画像は削除できる", async () => {
    const user = userEvent.setup();
    const editorProps = {
      ...emptyEditor,
      initialImages: [{ id: 42, sortOrder: 0, url: null }],
    };
    const { rerender } = render(
      <RouteImageEditor {...editorProps} disabled={false} />,
    );
    const addButton = screen.getByRole("button", { name: "画像を追加" });
    const imageSlide = screen.getByRole("listitem");
    expect(addButton.compareDocumentPosition(imageSlide)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(imageSlide).toContainElement(
      screen.getByText("画像を表示できません"),
    );
    rerender(
      <RouteImageEditor
        {...editorProps}
        initialImageLimit={1}
        disabled={false}
      />,
    );
    expect(screen.queryByRole("button", { name: "画像を追加" })).toBeNull();
    expect(screen.getByRole("listitem")).toContainElement(
      screen.getByText("画像を表示できません"),
    );
    await user.click(
      screen.getByRole("button", { name: "ルート画像 1 を削除" }),
    );
    expect(mocks.deleteRouteImage).toHaveBeenCalledWith({ imageId: 42 });
  });

  it("ドロップした画像が残り枠を超える場合はアップロードしない", () => {
    render(
      <RouteImageEditor
        {...emptyEditor}
        initialImageLimit={1}
        disabled={false}
      />,
    );
    fireEvent.drop(screen.getByRole("button", { name: "画像を追加" }), {
      dataTransfer: { types: ["Files"], files: [photo, photo] },
    });
    expect(mocks.toastError).toHaveBeenCalledWith(
      "追加できる画像はあと1枚です。",
    );
    expect(mocks.convertRouteImage).not.toHaveBeenCalled();
  });

  it("1枚目をサムネイルと表示し、一つ左へ移動した写真に表示を付け替える", async () => {
    const user = userEvent.setup();
    mocks.reorderRouteImages.mockImplementation(async () => {
      mocks.useRouteImagesQuery.mockReturnValue({
        data: {
          images: [
            { ...secondImage, sortOrder: 0 },
            { ...firstImage, sortOrder: 1 },
          ],
          maxImagesPerRoute: 10,
        },
        error: null,
      });
    });
    render(<RouteImageEditor {...editorWithImages} disabled={false} />);

    const firstPhoto = screen.getByRole("img", { name: "ルート画像 1" });
    const secondPhoto = screen.getByRole("img", { name: "ルート画像 2" });
    const [firstSlide, secondSlide] = screen.getAllByRole("listitem");
    const thumbnailBadge = screen.getByText("サムネイル");
    expect(firstSlide).toContainElement(thumbnailBadge);
    expect(firstSlide).toContainElement(firstPhoto);
    expect(secondSlide).toContainElement(secondPhoto);
    const moveRight = screen.getByRole("button", {
      name: "ルート画像 1 を一つ右へ移動",
    });
    const moveLeft = screen.getByRole("button", {
      name: "ルート画像 2 を一つ左へ移動",
    });
    expect(thumbnailBadge.parentElement).not.toContainElement(moveRight);
    expect(moveLeft).toHaveTextContent(/^左へ$/);
    expect(moveRight).toHaveTextContent(/^右へ$/);
    expect(
      screen.getByRole("button", { name: "ルート画像 1 を一つ左へ移動" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "ルート画像 2 を一つ右へ移動" }),
    ).toBeDisabled();

    await user.click(moveLeft);

    expect(mocks.reorderRouteImages).toHaveBeenCalledExactlyOnceWith({
      routeId: 1,
      imageIds: [43, 42],
    });
    await waitFor(() =>
      expect(secondPhoto).toHaveAccessibleName("ルート画像 1"),
    );
    expect(
      within(screen.getByRole("list")).getByText("サムネイル").parentElement,
    ).toContainElement(secondPhoto);
  });

  it("順番の保存に失敗すると先頭画像はそのままで再操作できる", async () => {
    const user = userEvent.setup();
    mocks.reorderRouteImages.mockRejectedValueOnce(new Error("save failed"));
    render(<RouteImageEditor {...editorWithImages} disabled={false} />);
    const moveButton = screen.getByRole("button", {
      name: "ルート画像 1 を一つ右へ移動",
    });

    await user.click(moveButton);

    await waitFor(() =>
      expect(mocks.toastError).toHaveBeenCalledWith(
        "画像の順番を変更できませんでした。再度お試しください。",
      ),
    );
    expect(screen.getByRole("img", { name: "ルート画像 1" })).toHaveAttribute(
      "src",
      firstImage.url,
    );
    expect(moveButton).toBeEnabled();
  });

  it("一部だけ成功した場合に成功した枚数と失敗を伝える", async () => {
    mocks.uploadRouteImage
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("upload failed"));
    render(<RouteImageEditor {...emptyEditor} disabled={false} />);
    fireEvent.change(screen.getByLabelText("追加するルート画像"), {
      target: { files: [photo, photo] },
    });
    await waitFor(() =>
      expect(mocks.toastError).toHaveBeenCalledWith(
        expect.stringMatching(
          /^1枚を追加しました。画像を追加できませんでした。/,
        ),
      ),
    );
  });
});
