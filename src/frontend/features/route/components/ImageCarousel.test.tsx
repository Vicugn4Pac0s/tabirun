import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { ImageCarousel } from "./ImageCarousel";

const { api } = vi.hoisted(() => ({
  api: {
    canScrollPrev: () => true,
    canScrollNext: () => true,
    scrollPrev: vi.fn(),
    scrollNext: vi.fn(),
    on: vi.fn().mockReturnThis(),
    off: vi.fn().mockReturnThis(),
  },
}));

vi.mock("embla-carousel-react", () => ({
  default: () => [() => undefined, api],
}));

afterEach(cleanup);

it("子要素がなければ一覧を出さず、子要素は渡した順に並べる", () => {
  const { rerender } = render(
    <ImageCarousel label="ルート画像">{[]}</ImageCarousel>,
  );
  expect(screen.queryByRole("list")).not.toBeInTheDocument();

  rerender(
    <ImageCarousel label="ルート画像">
      <span>1枚目</span>
      <span>2枚目</span>
    </ImageCarousel>,
  );

  const list = screen.getByRole("list", { name: "ルート画像" });
  expect(
    within(list)
      .getAllByRole("listitem")
      .map((item) => item.textContent),
  ).toEqual(["1枚目", "2枚目"]);
});

it("編集フォーム内の矢印でスライドを移動してもフォームを送信しない", async () => {
  const user = userEvent.setup();
  const submit = vi.fn();
  render(
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <ImageCarousel label="ルート画像">
        <span>1枚目</span>
        <span>2枚目</span>
      </ImageCarousel>
    </form>,
  );

  await user.click(screen.getByRole("button", { name: "前の画像へ" }));
  await user.click(screen.getByRole("button", { name: "次の画像へ" }));

  expect(api.scrollPrev).toHaveBeenCalledOnce();
  expect(api.scrollNext).toHaveBeenCalledOnce();
  expect(submit).not.toHaveBeenCalled();
});
