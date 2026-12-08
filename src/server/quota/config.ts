/**
 * クォータ設定マスタ（ハードコーディング）
 * 将来的にプラン別・月次制限なども追加予定
 */
export const QUOTA_CONFIG = {
  direction: {
    dailyLimit: 50,
  },
} as const satisfies Record<string, { dailyLimit: number }>;

export type QuotaFeature = keyof typeof QUOTA_CONFIG;

const DEFAULT_PLAN_LIMITS = {
  maxImagesPerRoute: 10,
} as const;

/** プランごとの利用上限を返す。画像枚数の上限は暫定で全プラン共通。 */
export function getPlanLimits(_plan?: string): {
  readonly maxImagesPerRoute: number;
} {
  return DEFAULT_PLAN_LIMITS;
}
