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
  it("詳細リンクに保存済み距離と設定ペースからの目安を表示する", () => {
    render(
      <RouteCard
        route={{
          id: 42,
          title: "川沿いのルート",
          distanceMeters: 6000,
          thumbnailUrl: null,
        }}
        pace="5:30"
      />,
    );
    const link = screen.getByRole("link", { name: /川沿いのルート/ });
    expect(link).toHaveAttribute("href", "/routes/42");
    expect(within(link).getByText("6.0")).toBeInTheDocument();
    expect(within(link).getByText("目安 33分")).toBeInTheDocument();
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
          distanceMeters: 6000,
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
          distanceMeters: 6000,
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

  it("距離がなければ距離と時間を未計測表示にする", () => {
    render(
      <RouteCard
        route={{
          id: 1,
          title: "未計測",
          distanceMeters: null,
          thumbnailUrl: null,
        }}
        pace="5:00"
      />,
    );
    expect(screen.getByText("—")).toBeInTheDocument();
    expect(screen.getByText("目安 —分")).toBeInTheDocument();
  });
  it("設定ペースがなければ距離だけを表示する", () => {
    render(
      <RouteCard
        route={{
          id: 1,
          title: "ペース未設定",
          distanceMeters: 8400,
          thumbnailUrl: null,
        }}
      />,
    );
    expect(screen.getByText("8.4")).toBeInTheDocument();
    expect(screen.getByText("目安 —分")).toBeInTheDocument();
  });
});
