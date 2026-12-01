"use client";

import { useEnterKey } from "~/frontend/hooks/shared/useEnterKey";
import MainActionButton from "~/frontend/features/route-points/components/MainActionButton";
import SubActionButton from "~/frontend/features/route-points/components/SubActionButton";

export type RouteControlAction = {
  disabled: boolean;
  onClick: () => void;
};

type RouteControlsProps = {
  pointAction: RouteControlAction & { type: "add" | "delete" };
  undoAction: RouteControlAction;
  saveAction: RouteControlAction & { label: string };
};

/** 地点の追加・削除、Undo、保存を配置する。地点操作が可能な場合はEnterにも対応する。 */
export function RouteControls({
  pointAction,
  undoAction,
  saveAction,
}: RouteControlsProps) {
  useEnterKey(pointAction.onClick, { enabled: !pointAction.disabled });

  return (
    <div
      className="grid h-16 w-full max-w-80 grid-cols-[1fr_auto_1fr] grid-rows-1 items-center rounded-lg bg-background px-2 shadow-lg"
      onKeyDown={(event) => {
        // ボタンのEnter操作を地点追加・削除のショートカットへ流さない。
        if (event.key === "Enter") event.stopPropagation();
      }}
    >
      <div className="min-w-0">
        <SubActionButton type="undo" label="1つ戻す" {...undoAction} />
      </div>
      <div className="relative -top-2 z-10">
        <MainActionButton {...pointAction} />
      </div>
      <div className="min-w-0">
        <SubActionButton type="save" {...saveAction} />
      </div>
    </div>
  );
}
