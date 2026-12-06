import {
  cleanup,
  fireEvent,
  render,
  screen,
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
    expect(link.querySelector("img")).toHaveAttribute("alt", "");
  });
  it("署名付きサムネイルを表示し、読み込めないときは仮画像に切り替える", () => {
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
    expect(image).toHaveAttribute("src", thumbnailUrl);
    if (!image) throw new Error("画像が表示されていません");
    fireEvent.error(image);
    expect(image.getAttribute("src")).toContain("route-sample.jpg");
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
