import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type * as DeleteRouteApi from "../api/useDeleteRoute";
import { RouteDeleteRefreshError } from "../api/useDeleteRoute";
import type { useDraftRoutesQuery } from "../api/useDraftRoutesQuery";
import { RouteDraftDialog } from "./RouteDraftDialog";
const { query, deleteRoute, deleteRoutes, success, error } = vi.hoisted(() => ({
  query: vi.fn(),
  deleteRoute: vi.fn(),
  deleteRoutes: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));
vi.mock("../api/useDeleteRoute", async (importOriginal) => ({
  ...(await importOriginal<typeof DeleteRouteApi>()),
  useDeleteRoute: () => ({ deleteRoute, deleteRoutes }),
}));
vi.mock("sonner", () => ({ toast: { success, error } }));
vi.mock("../api/useDraftRoutesQuery", () => ({ useDraftRoutesQuery: query }));
beforeEach(() => {
  deleteRoute.mockResolvedValue(undefined);
  deleteRoutes.mockResolvedValue({ failedCount: 0 });
  query.mockReturnValue({ drafts: [], isLoading: false, error: null });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});
describe("RouteDraftDialog", () => {
  it("閉じている間は一覧を取得しない", () => {
    render(<RouteDraftDialog open={false} onOpenChange={vi.fn()} />);
    expect(query).toHaveBeenCalledWith({ enabled: false });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("DBの下書きIDを使って地図編集から再開できる", () => {
    const drafts = [
      {
        id: 42,
        title: "作成途中",
        createdById: "owner",
        createdAt: new Date(),
        updatedAt: null,
      },
    ] satisfies ReturnType<typeof useDraftRoutesQuery>["drafts"];
    query.mockReturnValue({ drafts, isLoading: false, error: null });
    render(<RouteDraftDialog open onOpenChange={vi.fn()} />);
    expect(
      screen.getByRole("heading", { name: "下書きから再開" }),
    ).toHaveFocus();
    expect(screen.getByRole("link", { name: "作成途中" })).toHaveAttribute(
      "href",
      "/routes/42/edit",
    );
  });
  it("下書きがなければ新規作成を案内する", () => {
    render(<RouteDraftDialog open onOpenChange={vi.fn()} />);
    expect(
      screen.getByText(/作成途中のルートはありません/),
    ).toBeInTheDocument();
  });
  it("読み込み中を表示する", () => {
    query.mockReturnValue({ drafts: [], isLoading: true, error: null });
    render(<RouteDraftDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByRole("status")).toHaveTextContent(
      "下書きを読み込み中...",
    );
  });
  it("取得失敗はサーバーのmessageを出さずinlineで表示する", () => {
    query.mockReturnValue({
      drafts: [],
      isLoading: false,
      error: { message: "private detail" },
    });
    render(<RouteDraftDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "下書きを取得できませんでした。",
    );
    expect(screen.queryByText("private detail")).toBeNull();
  });
});

const drafts = [42, 43].map((id) => ({
  id,
  title: `下書き${id}`,
  createdById: "owner",
  createdAt: new Date(),
  updatedAt: null,
}));

describe("下書きの削除", () => {
  beforeEach(() => {
    query.mockReturnValue({ drafts, isLoading: false, error: null });
    vi.spyOn(window, "confirm").mockReturnValue(true);
  });

  it("確認なしで対象だけ削除し、最後の1件が消えてもダイアログを維持する", async () => {
    const onOpenChange = vi.fn();
    const confirm = vi.spyOn(window, "confirm");
    const { rerender } = render(
      <RouteDraftDialog open onOpenChange={onOpenChange} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "下書き42を削除" }));
    await waitFor(() =>
      expect(success).toHaveBeenCalledWith("下書きを削除しました。"),
    );
    expect(deleteRoute).toHaveBeenCalledExactlyOnceWith({ id: 42 });
    expect(confirm).not.toHaveBeenCalled();
    query.mockReturnValue({ drafts: [], isLoading: false, error: null });
    rerender(<RouteDraftDialog open onOpenChange={onOpenChange} />);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(
      screen.getByText(/作成途中のルートはありません/),
    ).toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalled();
    confirm.mockRestore();
  });

  it("削除中は対象行と削除操作を無効化し、連続送信を防ぐ", async () => {
    let finish: (() => void) | undefined;
    deleteRoute.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    render(<RouteDraftDialog open onOpenChange={vi.fn()} />);
    const button = screen.getByRole("button", { name: "下書き42を削除" });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(button).toBeDisabled();
    expect(
      screen.queryByRole("link", { name: "下書き42" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "下書き43" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "下書きを全て削除" }),
    ).toBeDisabled();
    expect(deleteRoute).toHaveBeenCalledOnce();
    await act(async () => finish?.());
  });

  it("失敗時に行を残してエラーを通知する", async () => {
    deleteRoute.mockRejectedValueOnce(new Error("private"));
    render(<RouteDraftDialog open onOpenChange={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "下書き42を削除" }));
    await waitFor(() => expect(error).toHaveBeenCalled());
    expect(screen.getByRole("link", { name: "下書き42" })).toBeInTheDocument();
    expect(screen.queryByText("private")).not.toBeInTheDocument();
  });

  it("個別削除後の更新失敗は削除失敗と区別して通知し、操作を再開できる", async () => {
    deleteRoute.mockRejectedValueOnce(
      new RouteDeleteRefreshError(new Error("private")),
    );
    render(<RouteDraftDialog open onOpenChange={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "下書き42を削除" }));
    await waitFor(() =>
      expect(error).toHaveBeenCalledExactlyOnceWith(
        "下書き一覧を更新できませんでした。時間をおいて再度お試しください。",
      ),
    );
    expect(
      screen.getByRole("button", { name: "下書き42を削除" }),
    ).toBeEnabled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(success).not.toHaveBeenCalled();
  });

  it("全て削除の確認をキャンセルすると一覧を維持して削除しない", () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<RouteDraftDialog open onOpenChange={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "下書きを全て削除" }));
    expect(confirm).toHaveBeenCalledWith(
      "下書き2件を全て削除しますか？この操作は取り消せません。",
    );
    expect(deleteRoute).not.toHaveBeenCalled();
    expect(deleteRoutes).not.toHaveBeenCalled();
    expect(screen.getAllByRole("link")).toHaveLength(2);
    expect(
      screen.getByRole("button", { name: "下書きを全て削除" }),
    ).toBeEnabled();
  });

  it("全て削除は表示中のIDを削除し、一部失敗しても続行する", async () => {
    deleteRoutes.mockResolvedValueOnce({ failedCount: 1 });
    render(<RouteDraftDialog open onOpenChange={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "下書きを全て削除" }));
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    await waitFor(() =>
      expect(error).toHaveBeenCalledWith(expect.stringContaining("1件")),
    );
    expect(deleteRoutes).toHaveBeenCalledExactlyOnceWith([42, 43]);
    expect(success).not.toHaveBeenCalled();
  });

  it("一括削除後の再取得に失敗しても操作を再開できる", async () => {
    deleteRoutes.mockRejectedValueOnce(new Error("private"));
    render(<RouteDraftDialog open onOpenChange={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "下書きを全て削除" }));
    await waitFor(() =>
      expect(error).toHaveBeenCalledWith(
        expect.stringContaining("一覧を更新できませんでした"),
      ),
    );
    expect(
      screen.getByRole("button", { name: "下書きを全て削除" }),
    ).toBeEnabled();
    expect(success).not.toHaveBeenCalled();
  });

  it("全件成功を通知しEnterを背面に伝播させない", async () => {
    const onKeyDown = vi.fn();
    render(
      <div onKeyDown={onKeyDown}>
        <RouteDraftDialog open onOpenChange={vi.fn()} />
      </div>,
    );
    const button = screen.getByRole("button", { name: "下書きを全て削除" });
    fireEvent.keyDown(button, { key: "Enter" });
    expect(onKeyDown).not.toHaveBeenCalled();
    fireEvent.click(button);
    await waitFor(() =>
      expect(success).toHaveBeenCalledWith("下書きを全て削除しました。"),
    );
  });
});
