# 更新のないルート下書きの定期削除

Issue #141 のルート下書きは、最終更新から30日（720時間）経過した時点で行ごと削除する。Supabase Cron（`pg_cron`）で毎日 UTC 0:00 に1回削除する。完了済みルートは残す。

経路計算結果の6列を消す毎時ジョブとは別ジョブである。経路計算結果の手順は [ROUTE_DIRECTION_CACHE.md](./ROUTE_DIRECTION_CACHE.md) を参照する。下書き行を削除すると、同じ行にある経路計算結果も一緒に消える。経路列だけの追加削除はしない。

## 削除対象

`public.tabirun_route` のうち、次を両方満たす行を `DELETE` する。

- `status = 'draft'`
- `coalesce(updated_at, created_at) <= (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') - INTERVAL '720 hours'`

作成直後の下書きは、アプリの更新時だけ `updated_at` を埋めるため `updated_at` が `NULL` になる。その行は `created_at` で期限を判定する。`updated_at` がある行は `updated_at` を使う。30日は暦月ではなく 30 × 24 時間とし、月の日数やDSTで期間の長さが変わらないようにする。

`status = 'completed'` の行は、更新日時が古くても削除しない。所有者では絞り込まない。登録後の実行は、全利用者の期限を超えた下書きを削除する。現時点では `tabirun_route` を参照する子テーブルはなく、削除はこの表の行だけが対象である。

`updated_at` と `created_at` はタイムゾーンなしの `timestamp` で、UTC の壁時計として保存する。期限は `(CURRENT_TIMESTAMP AT TIME ZONE 'UTC')` から 720 時間を引いた `timestamp` と比較する。両辺がタイムゾーンなしなので、セッションの TimeZone は結果に影響しない。

## 導入

本番用DBと Preview 用DBにそれぞれ1ジョブずつ登録する。環境の対応は [ENVIRONMENTS.md](./ENVIRONMENTS.md) を参照する。staging と PR プレビューは同じ Preview 用DBを共有するため、デプロイごとには登録しない。

1. 対象プロジェクト・DBと承認範囲を確認する。各DBへの `pg_cron` 有効化とジョブ登録は、対象・影響を示してそれぞれ明示承認を得る。全所有者の期限超過下書きが、次の UTC 0:00 から削除されることも承認範囲に含める。このリポジトリの変更だけでは登録されない。
2. `status` 列を追加する `0005_sad_stature.sql` 以降が適用済みであることを確認する。`updated_at` と `created_at` は初期スキーマからある。適用方法は [ENVIRONMENTS.md](./ENVIRONMENTS.md) を参照する。
3. Supabase Dashboard の Integrations → Cron で `pg_cron` を有効にする。すでに有効ならそのまま使う。他のジョブを消す可能性があるため、拡張の無効化・再インストールはしない。
4. Dashboard の SQL Editor で登録先のDBを再確認し、[設定SQL](../scripts/sql/schedule-draft-route-cleanup.sql) を、`tabirun_route` を削除できる管理者として実行する。アプリの Data API や supabase-js は使わない。これは DB 管理用の設定SQLであり、アプリからの DB アクセスは既存の Drizzle 経由を維持する。
5. 下記SQLでジョブ名・頻度・実行者・DB・削除SQL・有効状態を確認し、次の UTC 0:00 の実行後に成功履歴を確認する。同じジョブ登録者から同名で再実行すると、既存ジョブの schedule と command が上書きされる。別の登録者で重複登録しない。登録後に `active` が true であることを確認する。

```sql
SELECT jobid, jobname, schedule, database, username, active, command
FROM cron.job
WHERE jobname = 'tabirun-draft-route-cleanup';
```

期待値はジョブ1件、schedule が `0 0 * * *`、active が true。Supabase Cron は既定でスケジュールを GMT（UTC）として解釈する。`cron.timezone` は変更しない。変更するとこのジョブの日付境界がずれ、毎時ジョブの実行分も同じ基準になる。

設定SQLは拡張のインストールやテーブル作成を行わない。先に列の存在を確認し、登録をトランザクション内で行う。失敗した場合は ROLLBACK して原因を確認する。通常の `drizzle/` migration やアプリ起動処理には含めず、ローカルの通常 PostgreSQL で `pg_cron` を必須にしない。

Preview での確認を本番の設定済み確認として扱わない。確認日・対象環境・ジョブID・実行結果を、登録を行ったときの記録に残す。プロジェクト ref や接続文字列は残さない。

## 実行確認

本番・Preview それぞれで、Dashboard の Cron → History、または次の SQL で履歴を確認する。履歴の詳細にタイトルや地点を追加して記録しない。

```sql
SELECT runs.jobid, runs.status, runs.start_time, runs.end_time, runs.return_message
FROM cron.job_run_details AS runs
JOIN cron.job AS jobs ON jobs.jobid = runs.jobid
WHERE jobs.jobname = 'tabirun-draft-route-cleanup'
ORDER BY runs.start_time DESC
LIMIT 14;
```

直近の完了実行が成功し、直近の成功が48時間以内であることを確認する。1日1回の実行に対し、1回分の余裕を見た基準である。48時間を超えて成功がない、または失敗している場合は、DB稼働状態・ジョブの有効状態・権限・ロックを調べて復旧する。これは運用時の確認基準である。

自動の失敗通知は、このジョブには入れない。Healthchecks.io への `pg_net` ping は #65 が未着手のため、経路キャッシュ削除ジョブと合わせて #65 で配線する予定である。ping URL は秘密として扱い、リポジトリに置かない。

長時間のDB停止やジョブ停止があれば、Cron を設定しただけでは30日での削除を保証できない。再開時は成功履歴と期限超過件数を確認する。バックアップ復元時も、ジョブの復元・有効状態と残っている下書きを確認する。手動の削除や設定修正は対象DBごとに別途承認を得る。

```sql
SELECT count(*) AS overdue_drafts
FROM public.tabirun_route
WHERE status = 'draft'
  AND coalesce(updated_at, created_at)
    <= (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') - INTERVAL '720 hours';
```

実行直後は 0 件が正常である。次回実行の前には、前回成功後に期限を超えた下書きが残ることがある。件数が実行をまたいで増え続ける場合は失敗を疑う。件数だけを確認し、タイトルや登録地点はログへ出さない。

## 停止と登録の取り消し

停止も登録の取り消しも、期限を超えた下書きが残る操作なので、対象DBと影響を示して承認を得る。`pg_cron` 拡張全体や他のジョブ（`tabirun-route-direction-cleanup` を含む）は変更しない。

一時停止は、Dashboard で `tabirun-draft-route-cleanup` だけを Inactive にする。再開後は active と成功履歴を再確認する。

登録そのものを取り消すときは、ジョブ登録者として次を実行する。ジョブ定義が削除される。すでに削除された下書きは戻らない。行を戻すにはバックアップ復元が別途必要で、それも対象DBごとに承認を得る。

```sql
SELECT cron.unschedule('tabirun-draft-route-cleanup');
```

実行後、確認SQLで当該ジョブが 0 件であることを確かめる。

設定SQLの実行が途中で失敗した場合は、トランザクションを ROLLBACK する。失敗した登録はコミットしない。原因を直してから、承認範囲の中で再実行する。

## SQLの回帰確認

使い捨ての `pg_cron` 対応DBで、`status` 列の追加と設定SQLを適用した後、同じ登録者として [SQLテスト](../scripts/sql/schedule-draft-route-cleanup.test.sql) を実行する。本番・Preview では実行しない。

登録された削除SQLの対象テーブルを一時テーブルへ差し替え、次を検証する。

- 期限を超えた draft、ちょうど720時間の draft、`updated_at` が NULL で `created_at` が期限を超えた draft、別所有者の期限超過 draft は削除される
- 期限の直前の draft、`updated_at` が NULL の新しい draft、古い completed は行も経路列も変わらない

最後に ROLLBACK する。失敗した場合も ROLLBACK して一時テーブルを破棄する。テストは `cron.job` を更新しない。

`npm run test:run` はこの SQL テストや Cron の実発火を実行しない。通常のローカル Docker は `pg_cron` 非搭載のため、SQL テストと実発火は別途検証が必要。

## 参考

- [Supabase Cron](https://supabase.com/docs/guides/cron)
- [Cronの有効化](https://supabase.com/docs/guides/cron/install)
- [ジョブ登録・履歴確認](https://supabase.com/docs/guides/cron/quickstart)
