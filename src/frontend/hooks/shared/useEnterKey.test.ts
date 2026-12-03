import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, renderHook } from "@testing-library/react";
import { useEnterKey } from "~/frontend/hooks/shared/useEnterKey";

afterEach(() => {
  cleanup();
});

describe("useEnterKey", () => {
  it("再描画で再購読せず、最新のコールバックを使い、無効化と破棄で解除する", () => {
    const add = vi.spyOn(window, "addEventListener");
    const remove = vi.spyOn(window, "removeEventListener");
    const first = vi.fn();
    const latest = vi.fn();
    const { rerender, unmount } = renderHook(
      ({ onEnter, enabled }) => useEnterKey(onEnter, { enabled }),
      { initialProps: { onEnter: first, enabled: true } },
    );
    const keydownAdds = () =>
      add.mock.calls.filter(([event]) => event === "keydown");
    const keydownRemoves = () =>
      remove.mock.calls.filter(([event]) => event === "keydown");
    expect(keydownAdds()).toHaveLength(1);
    rerender({ onEnter: latest, enabled: true });
    expect(keydownAdds()).toHaveLength(1);
    expect(keydownRemoves()).toHaveLength(0);
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    expect(first).not.toHaveBeenCalled();
    expect(latest).toHaveBeenCalledOnce();
    rerender({ onEnter: latest, enabled: false });
    expect(keydownRemoves()).toHaveLength(1);
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    expect(latest).toHaveBeenCalledOnce();
    rerender({ onEnter: latest, enabled: true });
    unmount();
    expect(keydownRemoves()).toHaveLength(2);
    add.mockRestore();
    remove.mockRestore();
  });
  it("Enter キー押下時に onEnter を呼ぶ", () => {
    const onEnter = vi.fn();

    renderHook(() => useEnterKey(onEnter));

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));

    expect(onEnter).toHaveBeenCalledTimes(1);
  });

  it("enabled=false のとき Enter を押しても反応しない", () => {
    const onEnter = vi.fn();

    renderHook(() => useEnterKey(onEnter, { enabled: false }));

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));

    expect(onEnter).not.toHaveBeenCalled();
  });

  it("フォーム入力中の Enter では反応しない", () => {
    const onEnter = vi.fn();
    const preventDefault = vi.fn();
    const input = document.createElement("input");
    document.body.append(input);

    renderHook(() => useEnterKey(onEnter));

    const event = new KeyboardEvent("keydown", {
      key: "Enter",
      bubbles: true,
      cancelable: true,
    });
    Object.defineProperty(event, "preventDefault", {
      value: preventDefault,
    });
    input.dispatchEvent(event);

    expect(onEnter).not.toHaveBeenCalled();
    expect(preventDefault).not.toHaveBeenCalled();

    input.remove();
  });

  it("preventDefault=true のとき preventDefault を呼ぶ", () => {
    const onEnter = vi.fn();

    renderHook(() => useEnterKey(onEnter, { preventDefault: true }));

    const event = new KeyboardEvent("keydown", {
      key: "Enter",
      cancelable: true,
    });
    const preventDefault = vi.fn();
    Object.defineProperty(event, "preventDefault", {
      value: preventDefault,
    });

    window.dispatchEvent(event);

    expect(preventDefault).toHaveBeenCalledTimes(1);
  });
});
