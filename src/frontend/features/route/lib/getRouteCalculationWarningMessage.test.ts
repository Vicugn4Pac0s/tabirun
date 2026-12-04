import { describe, expect, it } from "vitest";
import { getRouteCalculationWarningMessage } from "./getRouteCalculationWarningMessage";

const quotaMessage = {
  details: "自動ルート生成の利用上限に達したため、経路を表示できません。",
  editable:
    "自動ルート生成の利用上限に達しました。経由地点を直線で結んで表示しています。",
  saved:
    "自動ルート生成の利用上限に達したため、経路を表示できません。地点マーカーのみ表示しています。",
} as const;

const failureMessage = {
  details: "経路を取得できませんでした。時間をおいて再度お試しください。",
  editable:
    "経路を取得できませんでした。経由地点のみ表示しています。時間をおいて再度お試しください。",
  saved:
    "経路を取得できませんでした。スタート・ゴールのみ表示しています。時間をおいて再度お試しください。",
} as const;

describe("getRouteCalculationWarningMessage", () => {
  it.each(["editable", "saved", "details"] as const)(
    "エラーがなければ %s でも案内を返さない",
    (mode) => {
      expect(getRouteCalculationWarningMessage(null, mode)).toBeNull();
    },
  );

  it.each(["editable", "saved", "details"] as const)(
    "TOO_MANY_REQUESTS の %s は上限の案内を返す",
    (mode) => {
      const error = {
        data: { code: "TOO_MANY_REQUESTS" },
        message: "private-provider-detail",
      };
      const message = getRouteCalculationWarningMessage(error, mode);
      expect(message).toBe(quotaMessage[mode]);
      expect(message).not.toContain("private-provider-detail");
    },
  );

  it.each(["editable", "saved", "details"] as const)(
    "その他のエラーの %s は取得失敗の案内を返す",
    (mode) => {
      const withMessage = {
        data: { code: "INTERNAL_SERVER_ERROR" },
        message: "private-provider-detail",
      };
      expect(getRouteCalculationWarningMessage(withMessage, mode)).toBe(
        failureMessage[mode],
      );
      expect(
        getRouteCalculationWarningMessage(withMessage, mode),
      ).not.toContain("private-provider-detail");
      expect(getRouteCalculationWarningMessage({ data: null }, mode)).toBe(
        failureMessage[mode],
      );
      expect(getRouteCalculationWarningMessage({}, mode)).toBe(
        failureMessage[mode],
      );
    },
  );
});
