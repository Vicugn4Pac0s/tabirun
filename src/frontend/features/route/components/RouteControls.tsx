"use client";

import type { ReactNode } from "react";
import { useEnterKey } from "~/frontend/hooks/shared/useEnterKey";
import MainActionButton from "~/frontend/features/route-points/components/MainActionButton";

import SubActionButton from "~/frontend/features/route-points/components/SubActionButton";
import type { useRoutePointEditor } from "../hooks/useRoutePointEditor";

type RouteControlsProps = {
  editor: Pick<
    ReturnType<typeof useRoutePointEditor>,
    | "isSelectedPointInRoute"
    | "canTogglePoint"
    | "toggleSelectedPoint"
    | "canUndo"
    | "undo"
  >;
  disabled: boolean;
  streetViewUnavailable: boolean;
  saveButton: ReactNode;
};

/** 地点操作・Undo・保存ボタンを配置し、地点操作が可能な場合はEnterにも対応する。 */
export function RouteControls({
  editor,
  disabled,
  streetViewUnavailable,
  saveButton,
}: RouteControlsProps) {
  const canEditPoint =
    editor.canTogglePoint && !streetViewUnavailable && !disabled;
  useEnterKey(editor.toggleSelectedPoint, { enabled: canEditPoint });

  return (
    <div
      className="grid h-16 w-full max-w-80 grid-cols-[1fr_auto_1fr] grid-rows-1 items-center rounded-lg bg-background px-2 shadow-lg"
      onKeyDown={(event) => {
        // ボタンのEnter操作を地点追加・削除のショートカットへ流さない。
        if (event.key === "Enter") event.stopPropagation();
      }}
    >
      <div className="min-w-0">
        <SubActionButton
          type="undo"
          label="1つ戻す"
          disabled={!editor.canUndo || disabled}
          onClick={editor.undo}
        />
      </div>
      <div className="relative -top-2 z-10">
        <MainActionButton
          type={editor.isSelectedPointInRoute ? "delete" : "add"}
          disabled={!canEditPoint}
          onClick={editor.toggleSelectedPoint}
        />
      </div>
      <div className="min-w-0">{saveButton}</div>
    </div>
  );
}
