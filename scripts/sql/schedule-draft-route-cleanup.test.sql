-- ローカルまたは使い捨てのpg_cron対応DB専用。本番・Previewでは実行しない。
-- status列（0005）とschedule-draft-route-cleanup.sqlの適用後、ジョブ登録者として実行する。
-- 1: 期限超過のdraft（updated_atが720時間超過、created_atは現在）
-- 2: ちょうど720時間のdraft
-- 3: 期限の1マイクロ秒前のdraft（created_atは古い）
-- 4: updated_atがNULLで、created_atが720時間を超過したdraft
-- 5: updated_atがNULLで、created_atが現在のdraft
-- 6: 期限を超えて古いcompleted
-- 7: 別所有者の期限超過draft
BEGIN;

CREATE TEMP TABLE draft_route_cleanup_cases
  (LIKE public.tabirun_route) ON COMMIT DROP;

INSERT INTO draft_route_cleanup_cases (
  id, title, status, points, created_by, created_at, updated_at, encoded_polyline
)
SELECT id, 'fixture',
  CASE WHEN id = 6 THEN 'completed' ELSE 'draft' END,
  '[]',
  CASE WHEN id = 7 THEN 'other' ELSE 'owner' END,
  CASE id
    WHEN 1 THEN (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')
    WHEN 4 THEN (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') - INTERVAL '720 hours 1 microsecond'
    WHEN 5 THEN (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')
    ELSE (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') - INTERVAL '1000 hours'
  END,
  CASE id
    WHEN 1 THEN (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') - INTERVAL '720 hours 1 microsecond'
    WHEN 2 THEN (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') - INTERVAL '720 hours'
    WHEN 3 THEN (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') - INTERVAL '720 hours' + INTERVAL '1 microsecond'
    WHEN 4 THEN NULL
    WHEN 5 THEN NULL
    WHEN 6 THEN (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') - INTERVAL '2000 hours'
    WHEN 7 THEN (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') - INTERVAL '720 hours 1 microsecond'
  END,
  'cached-path'
FROM generate_series(1, 7) AS fixture(id);

CREATE TEMP TABLE draft_route_cleanup_before ON COMMIT DROP
AS TABLE draft_route_cleanup_cases;

DO $test$
DECLARE
  cleanup_command text;
  cleanup_schedule text;
BEGIN
  -- btrim は空白だけを除く。設定SQLは改行から始まるため、先頭の空白類を除く。
  SELECT regexp_replace(command, '^[[:space:]]+', ''), schedule
  INTO STRICT cleanup_command, cleanup_schedule
  FROM cron.job
  WHERE jobname = 'tabirun-draft-route-cleanup'
    AND username = CURRENT_USER;

  IF cleanup_schedule <> '0 0 * * *' THEN
    RAISE EXCEPTION 'Draft cleanup must run once a day (0 0 * * *)';
  END IF;

  -- 登録済みのSQLを使い、削除先だけをテスト用の一時テーブルへ差し替える。
  IF cleanup_command NOT LIKE 'DELETE FROM public.tabirun_route%' THEN
    RAISE EXCEPTION 'Unexpected cleanup command. Review the registered job.';
  END IF;
  EXECUTE replace(cleanup_command, 'public.tabirun_route',
    'pg_temp.draft_route_cleanup_cases');

  IF EXISTS (
    SELECT 1 FROM draft_route_cleanup_cases WHERE id IN (1, 2, 4, 7)
  ) THEN
    RAISE EXCEPTION 'Expired drafts must be deleted, including the boundary and other owners';
  END IF;

  IF EXISTS (
    SELECT * FROM draft_route_cleanup_cases
    EXCEPT
    SELECT * FROM draft_route_cleanup_before WHERE id IN (3, 5, 6)
  ) OR EXISTS (
    SELECT * FROM draft_route_cleanup_before WHERE id IN (3, 5, 6)
    EXCEPT
    SELECT * FROM draft_route_cleanup_cases
  ) THEN
    RAISE EXCEPTION 'Fresh drafts and completed routes must be unchanged';
  END IF;

  RAISE NOTICE 'Draft route cleanup checks passed';
END;
$test$;

ROLLBACK;
