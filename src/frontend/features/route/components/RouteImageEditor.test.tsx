import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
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
    expect(screen.getByText("添付された画像はありません。")).toBeVisible();

    const input = screen.getByLabelText("追加するルート画像");
    const openPicker = vi.fn();
    input.addEventListener("click", openPicker);
    await user.tab();
    expect(screen.getByRole("button", { name: "画像を追加" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(openPicker).toHaveBeenCalledOnce();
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

    expect(await screen.findByRole("status")).toHaveTextContent("画像を追加中");
    expect(screen.getByRole("button", { name: "画像を追加" })).toBeDisabled();
    await waitFor(() =>
      expect(mocks.uploadRouteImage).toHaveBeenCalledWith(1, webp),
    );
    expect(mocks.convertRouteImage).toHaveBeenCalledWith(photo);
    finishUpload?.();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "画像を追加" })).toBeEnabled(),
    );
  });

  it("上限に達したら追加を無効にする。表示できない画像も削除できる", async () => {
    const user = userEvent.setup();
    const editorProps = {
      ...emptyEditor,
      initialImageLimit: 1,
      initialImages: [{ id: 42, sortOrder: 0, url: null }],
    };
    render(<RouteImageEditor {...editorProps} disabled={false} />);
    expect(screen.getByRole("button", { name: "画像を追加" })).toBeDisabled();
    expect(screen.getByText("画像を表示できません")).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "ルート画像 1 を削除" }),
    );
    expect(mocks.deleteRouteImage).toHaveBeenCalledWith({ imageId: 42 });
  });

  it("選択数が残り枠を超える場合はアップロードしない", () => {
    render(
      <RouteImageEditor
        {...emptyEditor}
        initialImageLimit={1}
        disabled={false}
      />,
    );
    fireEvent.change(screen.getByLabelText("追加するルート画像"), {
      target: { files: [photo, photo] },
    });
    expect(mocks.toastError).toHaveBeenCalledWith(
      "追加できる画像はあと1枚です。",
    );
    expect(mocks.convertRouteImage).not.toHaveBeenCalled();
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
