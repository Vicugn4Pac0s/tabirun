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
      expect(toBlob).toHaveBeenCalledWith(
        expect.any(Function),
        "image/webp",
        0.82,
      );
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
