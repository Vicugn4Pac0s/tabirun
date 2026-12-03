-- 本番・Previewへの実行は、対象DBごとの明示承認後に行う。
-- pg_cronの有効化と、status列を追加する0005の適用を先に済ませる。通常のmigrationには含めない。
-- 同じ登録者が同名で再実行すると、既存ジョブのscheduleとcommandが上書きされる。
BEGIN;

-- 列が不足した状態で、実行時に失敗するジョブだけが登録されるのを防ぐ。
DO $preflight$
BEGIN
  PERFORM status, updated_at, created_at
  FROM public.tabirun_route
  LIMIT 0;
END;
$preflight$;

SELECT cron.schedule(
  'tabirun-draft-route-cleanup',
  '0 0 * * *',
  $cleanup$
    DELETE FROM public.tabirun_route
    -- 作成直後の下書きは updated_at が NULL のため、created_at で期限を判定する。
    -- 列は UTC で保存した timestamp without time zone なので、UTC の壁時計から 30 × 24 時間を引く。
    WHERE status = 'draft'
      AND coalesce(updated_at, created_at)
        <= (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') - INTERVAL '720 hours';
  $cleanup$
);

COMMIT;
