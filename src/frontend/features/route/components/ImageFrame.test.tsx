import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { ImageFrame } from "./ImageFrame";

afterEach(cleanup);

it("指定した比率で画像枠を表示する", () => {
  render(
    <ImageFrame
      url="https://storage.example.test/route.webp"
      alt="写真"
      aspectRatio="16 / 9"
    />,
  );
  expect(screen.getByRole("img", { name: "写真" }).parentElement).toHaveStyle({
    aspectRatio: "16 / 9",
  });
});
