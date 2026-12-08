import { afterEach, describe, expect, it, vi } from "vitest";
import { convertRouteImage } from "./convertRouteImage";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("convertRouteImage", () => {
  it.each([
    [3200, 1800, 1600, 900],
    [1000, 2000, 800, 1600],
    [400, 200, 400, 200],
  ])(
    "縦横比を保ち、%i×%i を最大1600pxに変換する",
    async (width, height, expectedWidth, expectedHeight) => {
      const bitmap = { width, height, close: vi.fn() };
      vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue(bitmap));
      const drawImage = vi.fn();
      vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
        drawImage,
      } as unknown as CanvasRenderingContext2D);
      const webp = new Blob(["converted"], { type: "image/webp" });
      const toBlob = vi
        .spyOn(HTMLCanvasElement.prototype, "toBlob")
        .mockImplementation((callback) => callback(webp));

      const file = new File(["original"], "photo.png", { type: "image/png" });
      await expect(convertRouteImage(file)).resolves.toBe(webp);
      expect(drawImage).toHaveBeenCalledWith(
        bitmap,
        0,
        0,
        expectedWidth,
        expectedHeight,
      );
      expect(toBlob).toHaveBeenCalledExactlyOnceWith(
        expect.any(Function),
        "image/webp",
        0.82,
      );
      expect(bitmap.close).toHaveBeenCalledOnce();
    },
  );

  it.each([
    { webpResult: new Blob(["png"], { type: "image/png" }), name: "PNG" },
    { webpResult: null, name: "null" },
  ])("WebP変換が$nameを返した場合はJPEGに変換する", async ({ webpResult }) => {
    const bitmap = { width: 400, height: 200, close: vi.fn() };
    vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue(bitmap));
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      drawImage: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
    const jpeg = new Blob(["converted"], { type: "image/jpeg" });
    const toBlob = vi
      .spyOn(HTMLCanvasElement.prototype, "toBlob")
      .mockImplementationOnce((callback) => callback(webpResult))
      .mockImplementationOnce((callback) => callback(jpeg));
    const file = new File(["original"], "photo.png", { type: "image/png" });

    await expect(convertRouteImage(file)).resolves.toBe(jpeg);
    expect(toBlob).toHaveBeenNthCalledWith(
      1,
      expect.any(Function),
      "image/webp",
      0.82,
    );
    expect(toBlob).toHaveBeenNthCalledWith(
      2,
      expect.any(Function),
      "image/jpeg",
      0.85,
    );
    expect(bitmap.close).toHaveBeenCalledOnce();
  });

  it.each([
    { result: null, message: "JPEG conversion failed" },
    {
      result: new Blob([new Uint8Array(5 * 1024 * 1024 + 1)], {
        type: "image/jpeg",
      }),
      message: "Converted image is too large",
    },
  ])(
    "JPEG変換後に $message なら画像を返さない",
    async ({ result, message }) => {
      const bitmap = { width: 400, height: 200, close: vi.fn() };
      vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue(bitmap));
      vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
        drawImage: vi.fn(),
      } as unknown as CanvasRenderingContext2D);
      vi.spyOn(HTMLCanvasElement.prototype, "toBlob")
        .mockImplementationOnce((callback) => callback(null))
        .mockImplementationOnce((callback) => callback(result));
      const file = new File(["original"], "photo.png", { type: "image/png" });

      await expect(convertRouteImage(file)).rejects.toThrow(message);
      expect(bitmap.close).toHaveBeenCalledOnce();
    },
  );

  it("対応外の形式はデコード前に拒否する", async () => {
    const decode = vi.fn();
    vi.stubGlobal("createImageBitmap", decode);
    const file = new File(["original"], "photo.gif", { type: "image/gif" });

    await expect(convertRouteImage(file)).rejects.toThrow("Unsupported image");
    expect(decode).not.toHaveBeenCalled();
  });
});
