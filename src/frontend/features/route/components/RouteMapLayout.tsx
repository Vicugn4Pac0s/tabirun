"use client";

import type { ReactNode } from "react";
import { cn } from "~/frontend/lib/utils";
import { ResponsivePanel } from "~/frontend/components/app-ui/ResponsivePanel";
import { AuthUserMenu } from "~/frontend/features/auth/components/AuthUserMenu";

type RouteMapLayoutProps = {
  mapContent: ReactNode;
  streetViewContent?: ReactNode;
  topLeftContent?: ReactNode;
  topRightContent?: ReactNode;
  warningContent?: ReactNode;
  bottomContent?: ReactNode;
  panelContent: ReactNode;
  panelOpen: boolean;
  onPanelOpenChange: (open: boolean) => void;
};

/** 地図・下見・操作UI・情報パネルを配置する。モバイルは下見を上段、地図を下段に置く。 */
export function RouteMapLayout({
  mapContent,
  streetViewContent,
  topLeftContent,
  topRightContent,
  warningContent,
  bottomContent,
  panelContent,
  panelOpen,
  onPanelOpenChange,
}: RouteMapLayoutProps) {
  return (
    <div className="relative min-h-screen">
      <div
        data-street-view={streetViewContent ? "visible" : "hidden"}
        className={cn(
          "relative grid h-screen min-w-0 grid-cols-1",
          streetViewContent
            ? "grid-rows-2 min-[1201px]:grid-cols-2 min-[1201px]:grid-rows-1"
            : "grid-rows-1",
        )}
      >
        {streetViewContent && (
          <div
            role="region"
            aria-label="Street Viewで下見"
            className="relative h-full min-h-0 min-w-0"
          >
            {streetViewContent}
          </div>
        )}
        <div
          role="region"
          aria-label="ルートの地図"
          className={cn(
            "relative h-full min-h-0 min-w-0",
            streetViewContent && "min-[1201px]:order-first",
          )}
        >
          {mapContent}
          <div
            className="pointer-events-none absolute inset-x-3 top-3 z-20 space-y-3 md:inset-x-6 md:top-6"
            onKeyDown={(event) => {
              // 上部UIのEnter操作を地点追加・削除へ流さない。
              if (event.key === "Enter") event.stopPropagation();
            }}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              {topLeftContent && (
                <div className="pointer-events-auto">{topLeftContent}</div>
              )}
              {topRightContent && (
                <div className="pointer-events-auto ml-auto flex flex-wrap justify-end gap-2">
                  {topRightContent}
                </div>
              )}
            </div>
            {warningContent && (
              <div className="pointer-events-auto">{warningContent}</div>
            )}
          </div>
          {bottomContent && (
            <div className="absolute inset-x-3 bottom-4 z-10 flex justify-center md:inset-x-6 md:bottom-6">
              {bottomContent}
            </div>
          )}
        </div>
      </div>
      <div
        onKeyDown={(event) => {
          // パネルのEnter操作を、地図の地点追加・削除ショートカットへ流さない。
          if (event.key === "Enter") event.stopPropagation();
        }}
      >
        <ResponsivePanel
          title="ルート情報"
          open={panelOpen}
          onOpenChange={onPanelOpenChange}
        >
          {panelContent}
        </ResponsivePanel>
      </div>
      <div className="absolute right-3 top-3 z-40">
        <AuthUserMenu />
      </div>
    </div>
  );
}
