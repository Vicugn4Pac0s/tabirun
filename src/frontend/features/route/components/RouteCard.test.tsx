import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { RouteCard } from "./RouteCard";

afterEach(cleanup);

describe("RouteCard", () => {
  it("詳細リンクに保存済みの距離区分を表示する", () => {
    render(
      <RouteCard
        route={{
          id: 42,
          title: "川沿いのルート",
          distanceCategory: "middle",
          thumbnailUrl: null,
        }}
      />,
    );
    const link = screen.getByRole("link", { name: /川沿いのルート/ });
    expect(link).toHaveAttribute("href", "/routes/42");
    expect(within(link).getByText("ミドル 5〜10km")).toBeInTheDocument();
    expect(within(link).getByText("NO IMAGE").parentElement).toHaveStyle({
      aspectRatio: "4 / 3",
    });
    expect(link.querySelector("img")).not.toBeInTheDocument();
  });
  it("署名付きサムネイルを表示し、読み込めないときはNO IMAGEに切り替える", () => {
    const thumbnailUrl = "https://storage.example.test/route.webp?token=signed";
    render(
      <RouteCard
        route={{
          id: 42,
          title: "川沿いのルート",
          distanceCategory: "middle",
          thumbnailUrl,
        }}
      />,
    );
    const image = screen.getByRole("link").querySelector("img");
    if (!image) throw new Error("画像が表示されていません");
    expect(image).toHaveAttribute("src", thumbnailUrl);
    expect(image).toHaveAttribute("alt", "");
    fireEvent.error(image);
    expect(screen.getByText("NO IMAGE")).toBeInTheDocument();
    expect(image).not.toBeInTheDocument();
  });

  it("一覧でも縦長サムネイルは4:3の枠に全体を収める", async () => {
    render(
      <RouteCard
        route={{
          id: 42,
          title: "縦長の写真があるルート",
          distanceCategory: "middle",
          thumbnailUrl: "https://storage.example.test/portrait.webp",
        }}
      />,
    );
    const image = screen.getByRole("link").querySelector("img");
    if (!image) throw new Error("画像が表示されていません");
    Object.defineProperties(image, {
      naturalWidth: { value: 800 },
      naturalHeight: { value: 1600 },
    });
    fireEvent.load(image);

    await waitFor(() => expect(image).toHaveClass("object-contain"));
    expect(image.parentElement).toHaveStyle({ aspectRatio: "4 / 3" });
  });

  it("区分がなければ未設定を表示する", () => {
    render(
      <RouteCard
        route={{
          id: 1,
          title: "未計測",
          distanceCategory: null,
          thumbnailUrl: null,
        }}
      />,
    );
    expect(screen.getByText("—")).toBeInTheDocument();
    expect(screen.getByRole("link")).toHaveAccessibleName(/距離区分未設定/);
  });
});
