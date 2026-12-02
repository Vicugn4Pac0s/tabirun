import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import SubActionButton from "~/frontend/features/route-points/components/SubActionButton";
import { RouteControls } from "./RouteControls";

afterEach(cleanup);

describe("RouteControls", () => {
  it.each(["add", "delete"] as const)(
    "3つの操作を表示し、それぞれ通知する（%s）",
    async (type) => {
      const onPoint = vi.fn();
      const onUndo = vi.fn();
      const onSave = vi.fn();
      const user = userEvent.setup();
      render(
        <RouteControls
          pointType={type}
          canTogglePoint={true}
          onTogglePoint={onPoint}
          leftButton={
            <SubActionButton
              type="undo"
              label="1つ戻す"
              disabled={false}
              onClick={onUndo}
            />
          }
          rightButton={
            <SubActionButton
              type="save"
              label="詳細入力へ"
              disabled={false}
              onClick={onSave}
            />
          }
        />,
      );
      expect(screen.getAllByRole("button")).toHaveLength(3);
      await user.click(
        screen.getByRole("button", {
          name: type === "add" ? "地点を追加" : "地点を削除",
        }),
      );
      await user.click(screen.getByRole("button", { name: "1つ戻す" }));
      await user.click(screen.getByRole("button", { name: "詳細入力へ" }));
      expect(onPoint).toHaveBeenCalledOnce();
      expect(onUndo).toHaveBeenCalledOnce();
      expect(onSave).toHaveBeenCalledOnce();
    },
  );

  it("Enterの地点操作と、入力欄・各ボタンのEnterを混同しない", async () => {
    const onPoint = vi.fn();
    const onUndo = vi.fn();
    const onSave = vi.fn();
    const user = userEvent.setup();
    render(
      <>
        <input aria-label="ルート名" />
        <RouteControls
          pointType="add"
          canTogglePoint={true}
          onTogglePoint={onPoint}
          leftButton={
            <SubActionButton
              type="undo"
              label="1つ戻す"
              disabled={false}
              onClick={onUndo}
            />
          }
          rightButton={
            <SubActionButton
              type="save"
              label="更新する"
              disabled={false}
              onClick={onSave}
            />
          }
        />
      </>,
    );
    fireEvent.keyDown(window, { key: "Enter" });
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" });
    screen.getByRole("button", { name: "1つ戻す" }).focus();
    await user.keyboard("{Enter}");
    screen.getByRole("button", { name: "更新する" }).focus();
    await user.keyboard("{Enter}");
    screen.getByRole("button", { name: "地点を追加" }).focus();
    await user.keyboard("{Enter}");
    expect(onPoint).toHaveBeenCalledTimes(2);
    expect(onUndo).toHaveBeenCalledOnce();
    expect(onSave).toHaveBeenCalledOnce();
  });

  it("各操作の無効状態を反映し、無効な地点操作はEnterでも実行しない", async () => {
    const onPoint = vi.fn();
    const onUndo = vi.fn();
    const onSave = vi.fn();
    const user = userEvent.setup();
    render(
      <RouteControls
        pointType="add"
        canTogglePoint={false}
        onTogglePoint={onPoint}
        leftButton={
          <SubActionButton
            type="undo"
            label="1つ戻す"
            disabled={true}
            onClick={onUndo}
          />
        }
        rightButton={
          <SubActionButton
            type="save"
            label="保存中..."
            disabled={true}
            onClick={onSave}
          />
        }
      />,
    );
    for (const button of screen.getAllByRole("button")) {
      expect(button).toBeDisabled();
      await user.click(button);
    }
    fireEvent.keyDown(window, { key: "Enter" });
    expect(onPoint).not.toHaveBeenCalled();
    expect(onUndo).not.toHaveBeenCalled();
    expect(onSave).not.toHaveBeenCalled();
  });
});
