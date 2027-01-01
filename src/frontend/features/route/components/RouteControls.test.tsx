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
          editor={{
            isSelectedPointInRoute: type === "delete",
            canTogglePoint: true,
            toggleSelectedPoint: onPoint,
            canUndo: true,
            undo: onUndo,
          }}
          disabled={false}
          streetViewUnavailable={false}
          saveButton={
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
          editor={{
            isSelectedPointInRoute: false,
            canTogglePoint: true,
            toggleSelectedPoint: onPoint,
            canUndo: true,
            undo: onUndo,
          }}
          disabled={false}
          streetViewUnavailable={false}
          saveButton={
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

  it("Undo履歴がないときは「1つ戻す」だけを無効にする", async () => {
    const onUndo = vi.fn();
    const user = userEvent.setup();
    render(
      <RouteControls
        editor={{
          isSelectedPointInRoute: false,
          canTogglePoint: true,
          toggleSelectedPoint: vi.fn(),
          canUndo: false,
          undo: onUndo,
        }}
        disabled={false}
        streetViewUnavailable={false}
        saveButton={<SubActionButton type="save" label="更新する" />}
      />,
    );

    const undoButton = screen.getByRole("button", { name: "1つ戻す" });
    expect(undoButton).toBeDisabled();
    expect(screen.getByRole("button", { name: "地点を追加" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "更新する" })).toBeEnabled();
    await user.click(undoButton);
    expect(onUndo).not.toHaveBeenCalled();
  });

  it("各操作の無効状態を反映し、無効な地点操作はEnterでも実行しない", async () => {
    const onPoint = vi.fn();
    const onUndo = vi.fn();
    const onSave = vi.fn();
    const user = userEvent.setup();
    render(
      <RouteControls
        editor={{
          isSelectedPointInRoute: false,
          canTogglePoint: true,
          toggleSelectedPoint: onPoint,
          canUndo: true,
          undo: onUndo,
        }}
        disabled={true}
        streetViewUnavailable={false}
        saveButton={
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
