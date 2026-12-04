import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useRouteDraftDialog } from "./useRouteDraftDialog";

const { query } = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock("../api/useDraftRoutesQuery", () => ({ useDraftRoutesQuery: query }));
const ready = { drafts: [{ id: 1 }], isLoading: false, error: null };
const idle = { isDirty: false, isSaving: false };
beforeEach(() => query.mockReturnValue(ready));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("useRouteDraftDialog", () => {
  it("初回取得が終わってから下書きがある場合だけ開く", () => {
    query.mockReturnValue({ ...ready, drafts: [], isLoading: true });
    const { result, rerender } = renderHook(() => useRouteDraftDialog(idle));
    expect(result.current.draftsOpen).toBe(false);
    query.mockReturnValue(ready);
    rerender();
    expect(result.current.draftsOpen).toBe(true);
    act(() => result.current.setDraftsOpen(false));
    rerender();
    expect(result.current.draftsOpen).toBe(false);
  });

  it.each([
    { ...ready, drafts: [] },
    { ...ready, error: new Error("failed") },
  ])("初回が空か失敗なら後からデータが変わっても自動表示しない", (initial) => {
    query.mockReturnValue(initial);
    const { result, rerender } = renderHook(() => useRouteDraftDialog(idle));
    expect(result.current.draftsOpen).toBe(false);
    query.mockReturnValue(ready);
    rerender();
    expect(result.current.draftsOpen).toBe(false);
    act(() => result.current.setDraftsOpen(true));
    expect(result.current.draftsOpen).toBe(true);
  });

  it.each([
    { isDirty: true, isSaving: false },
    { isDirty: false, isSaving: true },
  ])("取得前に編集・保存を始めたら自動表示しない", (busy) => {
    query.mockReturnValue({ ...ready, drafts: [], isLoading: true });
    const { result, rerender } = renderHook(
      (props) => useRouteDraftDialog(props),
      { initialProps: idle },
    );
    rerender(busy);
    query.mockReturnValue(ready);
    rerender(idle);
    expect(result.current.draftsOpen).toBe(false);
  });

  it("取得中に手動で開閉した場合も再取得で開かない", () => {
    query.mockReturnValue({ ...ready, drafts: [], isLoading: true });
    const { result, rerender } = renderHook(() => useRouteDraftDialog(idle));
    act(() => result.current.setDraftsOpen(true));
    expect(result.current.draftsOpen).toBe(true);
    act(() => result.current.setDraftsOpen(false));
    query.mockReturnValue(ready);
    rerender();
    expect(result.current.draftsOpen).toBe(false);
  });
});
