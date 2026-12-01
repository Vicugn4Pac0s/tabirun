"use client";

import type { ReactNode } from "react";
import { useEnterKey } from "~/frontend/hooks/shared/useEnterKey";
import MainActionButton from "~/frontend/features/route-points/components/MainActionButton";

type RouteControlsProps = {
  pointType: "add" | "delete";
  canTogglePoint: boolean;
  onTogglePoint: () => void;
  leftButton: ReactNode;
  rightButton: ReactNode;
};

/** 中央の地点操作と左右のUIを配置する。地点操作が可能な場合はEnterにも対応する。 */
export function RouteControls({
  pointType,
  canTogglePoint,
  onTogglePoint,
  leftButton,
  rightButton,
}: RouteControlsProps) {
  useEnterKey(onTogglePoint, { enabled: canTogglePoint });

  return (
    <div
      className="grid h-16 w-full max-w-80 grid-cols-[1fr_auto_1fr] grid-rows-1 items-center rounded-lg bg-background px-2 shadow-lg"
      onKeyDown={(event) => {
        // ボタンのEnter操作を地点追加・削除のショートカットへ流さない。
        if (event.key === "Enter") event.stopPropagation();
      }}
    >
      <div className="min-w-0">{leftButton}</div>
      <div className="relative -top-2 z-10">
        <MainActionButton
          type={pointType}
          disabled={!canTogglePoint}
          onClick={onTogglePoint}
        />
      </div>
      <div className="min-w-0">{rightButton}</div>
    </div>
  );
}
