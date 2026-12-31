# Frontend Guide

画面の書き方。依存の向き、共通化の基準、承認とGitは `AGENTS.md`。サーバーの書き方は `docs/BACKEND_GUIDE.md`。迷ったら近くの既存実装を真似る。

既存コードとのずれは、そのファイルを触る依頼の範囲内でのみ直す。一括修正はしない。ガイドの例が実装と違うときは、実装を確認してから書く。

## 1. 画面とコンポーネント

- 画面は `src/app/**/page.tsx` が認証・プロフィール状態の出し分け、redirect、取得、配置を行い、feature の `screens/` を置く。
  - `app/page.tsx`: ログイン済みは `Dashboard`、未ログインは `Home`。プロフィール行があり未完了なら `/setup-profile` へredirectする。prefetch するときだけ `HydrateClient` で包む。
  - `app/routes/[id]/page.tsx` → `RouteDetail`（`DefaultLayout` と `PageContainer`）。
  - `app/routes/new/page.tsx` → `RouteCreateMap`。`app/routes/[id]/edit/page.tsx` → `RouteEditMap`。地図ページは `DefaultLayout` を使わず、自身で `<main>` を置く。
- page ではDBを直接クエリせず、`src/server/features/<feature>/` の副作用のない読み取り関数（`import "server-only"`。例: `user/service.ts` の `getUserHomePageSettings`）か `~/trpc/server` の `api` を使う。読み取り関数へ `db` を渡すためのimportは許容する（例: `app/page.tsx`、`app/setup-profile/page.tsx`）。
- 通常ページの `<main>` は `DefaultLayout` が持つ。`ProtectedPageFallback` は本文だけを返し、呼出側の本文領域に置く。通常ページでは `DefaultLayout` の中、地図ページでは自前の `<main>` の中に置く。本文の幅は `PageContainer`（`size="normal" | "narrow"`）で揃える。
- 画面コンポーネントは `features/<feature>/screens/` に置き、名前は画面の役割が分かるものにして `Screen` 接尾辞を付けない（例: `Home`、`RouteDetail`、`UserProfileEdit`）。部品は `components/`、テストは対象の隣に置く。
- Context が要る画面は外側で Provider を巻き、中身は同じファイルの非 export に書く（例: `RouteCreateMap` が `GoogleMapProvider` と `RouteCreateMapContent` を分ける）。
- 新規 component は **named export**（既存の default export は触らない）。ファイル名は `PascalCase.tsx` = コンポーネント名。props 型は **`type XxxProps`**（新規のみ。既存は触らない）。
- 新規の画面コンポーネントと `features/<feature>/hooks` の画面ロジックは **`function` 宣言**にする。`features/*/api/` の hook は **アロー関数**にする。
- `src/app` から直接 import される client 境界には **`"use client"` を必ず付ける**。子 component への付与は任意。
- 画面ロジック（送信・遷移・toast・二重送信防止・confirm）は `hooks/use<Feature><Action>` に出し、component は hook の戻り値を並べる（例: `useRouteDelete`、`useRouteDetailEdit`）。地図作成・編集の保存イベントは、保存ボタンと遷移先を同じ画面で追えるように、各画面で扱う。
- 再表示で state を捨てたい画面は page 側で `key` を渡す（例: `<RouteDetail key={route.id} route={route} />`、`<RouteEditMap key={route.id} route={route} />`）。
- 差分は ReactNode の slot で受ける。地図画面の配置は `RouteMapLayout`（`mapContent`、`streetViewContent`、`topLeftContent`、`topRightContent`、`warningContent`、`bottomContent`、`panelContent`）。経路と地点の描画は `RouteMapCanvas` で、`GoogleMapProvider` の内側に置き、追加の地図要素は `children` で渡す。文言差分はオブジェクト1つで渡す（idle / pending など、同時に変わる文言をまとめる）。
- props にデータ取得の hook を渡さない。取得は使う側（画面 or 葉の部品）で `features/*/api` の hook を呼ぶ（例: `PaceSelect` が `usePacesQuery` を内部で呼ぶ）。
- `src/frontend/components/app-ui` の部品は tRPC・feature・業務文言を持たない（例: `WarningBanner`、`StatValue`、`Selectbox`、`FormField`、`InlineError`、`LoadingOverlay`、`PageContainer`、`ResponsivePanel`、`ActionsDropdownMenu`）。
- 共通の離脱確認は `NavigationGuardProvider` が配下に `confirmNavigation` を渡す。置くのは画面側（`RouteCreateMap`、`RouteEditMap`、`RouteDetailEdit`）。`RouteMapLayout` は受け取らない。`GuardedLink` は Next.js の `Link` の `onNavigate` で確認し、拒否時は遷移を中止する。Providerの外では通常どおり遷移する。

## 2. フォーム

- フォームは react-hook-form + `zodResolver(shared/schemas の schema)`。フォーム値には `shared/schemas` で `z.infer` から定義した型を使う（例: `UserProfileUpdateInput`、`RouteCreateDraftInput`）。
- 新規では `useForm` と送信処理を画面hookが持ち、フォームcomponentは渡されたformでフィールドを描画する。この形の現行例は `useUserInitialProfile` → `InitialProfileForm`（進行フラグは `isCompleting` を `isSubmitting` として渡す）。
- プロフィール編集は `useUserProfileEdit` がformと送信を持ち、フィールドのJSXは画面 `UserProfileEdit` にある。ルート名の入力は `useRouteDetailEdit` と画面 `RouteDetailEdit` が同じ関係になる。
- 地図でのルート作成・編集では `useRoutePointEditor` が地点一覧・選択・追加・削除・Undoを管理する。
- `useRoutePointChanges` が地点一覧の検証と破棄確認を担当し、`RouteCreateMap` と `RouteEditMap` が保存・遷移を扱う。
- ラベルとフィールドエラーは `FormField` を使う。子の入力には渡された `id`、`aria-invalid`、`aria-describedby` を展開する。エラー色は **`text-destructive`**。表示タイミングの判断は呼出側に残す（例: `RouteDetailEdit` は touched または submit 後に出す）。フィールドエラー専用の別部品は作らない。
- 送信ボタンは送信中に無効化する。ルートの保存は `canSave` も含める。地図の保存は `disabled={!canSave || isSaving}`、ルート詳細は `disabled={isSaving || !canSave}`、プロフィール編集は `disabled={isUpdating}`。ラベルは pending 中に「保存中...」「更新中...」へ切り替える。

## 3. ボタンと見た目

- 通常の操作・送信・画面遷移は `~/frontend/components/ui/button` の `Button` を使う。見た目の違いのために別コンポーネントを新設しない。
- 色・枠線・影は `variant`（`default` / `outline` / `ghost`）、高さ・内側の余白・文字サイズ・角丸は `size`（`default` / `sm` / `lg`）。足りないときだけ `button.tsx` の `buttonVariants`（cva）にバリアントを追加する。フォーカスと無効状態は共通定義のままにする。
- 呼び出し側の `className` は幅・配置・外側の余白に限る（例: `className="w-full md:w-auto"`）。
- 送信は `type="submit"`、送信以外の操作は `type="button"`。
  - 例: `<Button type="submit" size="lg" disabled={isUpdating}>保存する</Button>`。
- 画面遷移は `Button asChild` と `Link` を組み合わせる。`asChild` は子のリンクにButtonのスタイルを渡し、`button` を生成しない。離脱確認が要るリンクは `GuardedLink` を使う。`button` と `a` を入れ子にしない。
  - 例: `<Button asChild size="lg"><Link href="/routes/new">新しいルートを作る</Link></Button>`（`Dashboard`）。
- 地図上の専用操作は `ui/button` にまとめない。地点の追加・削除は `MainActionButton`、Undo と保存の補助操作は `SubActionButton`、距離とパネル開閉は `RouteMenuButton`、地図上の戻るは `RouteBackLink`。これらは円形の主操作、アイコンとラベルの縦積み、距離ラベル、アイコンだけの戻る、と役割が違う。
- 地図上部の「⋯」は `ActionsDropdownMenu`（app-ui）がトリガーを持つ。通常の `Button` と見た目を揃えるためだけに統合しない。高さ・角丸・背景・影・フォーカス・無効のように、同じ理由で同時に変わるベースを共有するときも、コンポーネントは分けたまま cva に置く。

## 4. 状態表示

- 読み込み中はテキストと ARIA（例: `Dashboard` の `<p role="status">ルートを読み込み中...</p>`）。地図上の読み込みは `LoadingOverlay`。
- query の失敗は inline。画面内の取得エラーは `InlineError`（`role="alert"`、`text-destructive`。例: `Dashboard` のルート一覧）。mutation の成否は toast。
- 空状態は説明と次の行動へのボタン（例: `Dashboard` のルート0件）。
- アプリ共通のエラー画面は **`app/not-found.tsx`** と **`app/error.tsx`**。**`loading.tsx` は今は作らない**。
- toast の文言は **「。」で終える**。`Toaster` は `app/layout.tsx`。エラー文言は「〜できませんでした。時間をおいて再度お試しください。」を基本にする。

## 5. データ取得とエラー処理

### 取得

- サーバー（RSC）: 画面の初期データは page で取得して **props で渡す**。`HydrateClient` は **prefetch するときだけ** 使う。
  - tRPC 経由: `api` from `~/trpc/server`（例: `api.route.getById`）。
  - 型は `RouterOutputs[...]` から `Pick` する（例: `RouteDetail` の props 型）。
- クライアント: 更新・共有するデータは `features/*/api/useXxxQuery` 経由。戻り値は名前付きデータと `isLoading`、`error`。一覧は `?? []`、単体は `?? null`（例: `useRoutesQuery`、`useCurrentUserQuery`、`usePacesQuery`）。
- `createQueryClient` の既定 `staleTime` は 30 秒（SSR直後の即時再取得を避ける）。共有データを取る query hook は個別に `staleTime: Infinity` とし、鮮度は mutation の invalidate で保つ。グローバル既定は変えない。外部 API 課金系は加えて `retry: false`（例: `useGoogleMapDirectionQuery`）。
- mutation hook 名は **`use<動詞><名詞>`**（例: `useCreateRouteDraft`、`useUpdateRoutePoints`、`useUpdateRouteDetails`、`useDeleteRoute`、`useCompleteRoute`、`useUpdateUserProfile`）。
- 戻り値は操作関数、進行フラグ、`error`、`reset`。進行フラグは動詞に合わせる（`isCreating`、`isUpdating`、`isDeleting`、`isCompleting`）。例: `useUpdateRoutePoints` は `{ updatePoints, isUpdating, error, reset }`。
- `onSuccess` で影響する query を invalidate する。複数なら `Promise.all`。
- mutation の結果は **`try { await ... } catch { toast.error(...) }`** で受ける。画面hookがtoastと二重送信防止を持つ。
- 保存・削除後に一覧や詳細が RSC 由来の画面へ戻るときは `router.push` または `router.replace` の後に `router.refresh()`（例: `useUserProfileEdit` は `push`、`RouteCreateMap` と `useRouteDelete` は `replace`）。

### エラー

- 保護対象のpageは `server/auth/getProtectedPageState.ts` で状態を取得し、未ログイン・初期設定前なら `app/_components/ProtectedPageFallback.tsx` に状態を渡して早期returnする。準備完了時だけpage内でデータ取得と通常画面の描画へ進む。未ログインなら `Login`、プロフィール行が存在して未完了なら `UserInitialProfile` をその場で表示し、redirectしない。プロフィール行がない場合は通常の画面描画へ進む。
- ホーム（`app/page.tsx`）はプロフィール行が存在して未完了なら `/setup-profile` へredirectする。`app/setup-profile/page.tsx` は未ログインならログイン画面を表示し、プロフィール行がない、または完了済みなら `/` へredirectする。
- URL param は Zod で検証し不正なら `notFound()`（例: `routeIdParamSchema`）。
- page での tRPC 呼び出しは `TRPCError` の `NOT_FOUND` だけ `notFound()` に変え、それ以外は再 throw する（404 で隠さない）。`app/routes/[id]/page.test.tsx` などが `routePage.test-helpers.ts` の共通ケースでこれを検証する。
- router: 所有者条件付きで見つからなければ `NOT_FOUND`、未ログイン `UNAUTHORIZED`（`protectedProcedure`）、クォータ `TOO_MANY_REQUESTS`（`checkQuota`）。
- frontend は `error.data?.code` でだけ分岐し、server の `message` を画面に出さない。ユーザー向け文言は frontend（`features/*/lib`）で決める（例: `getRouteCalculationWarningMessage` が `TOO_MANY_REQUESTS` を上限メッセージに変換）。
- 出し分け: mutation → `toast.success` / `toast.error`。query 失敗 → `InlineError` などの inline。続行可能なら `WarningBanner` で縮退（例: 経路取得失敗時は直線表示）。入力エラー → `FormField`。

## 6. 命名とファイル構成

- feature内の複数ファイルで使う定数は `features/<feature>/constants.ts` に置く。ファイル内だけで使う定数はそのファイルに置く（例: `RunMetricsPanel` の `DEFAULT_WEIGHT_KG`）。
- アプリ共通の定数・設定は `frontend/config.ts` に置く（例: 地図の初期位置・ズーム `GOOGLE_MAP_DEFAULT_CENTER`）。featureに閉じない共通型は `frontend/types/` に置く（例: `frontend/lib/running.ts` からも使う `Pace`）。入力制約とその推論型は `shared/schemas` に置く。
- `components/ui` だけは shadcn 生成の kebab-case（例: `button.tsx`、`dropdown-menu.tsx`）。
- hook ファイルは `useXxx.ts`。query は `useXxxQuery`、画面ロジック hook は `use<Feature><Action>`（例: `useRoutePointChanges`、`useRoutePointEditor`）。
- lib: 1関数1ファイル、`camelCase` の動詞始まり（`getRouteMenuLabel.ts`）。汎用の計算群は1ファイルにまとめてよい（`frontend/lib/running.ts`）。
- feature の型は `features/<feature>/types.ts`、Context は `features/<feature>/providers/XxxProvider.tsx`（例: `GoogleMapProvider`。`useGoogleMap` を同ファイルから export）。
- feature非依存の共通Contextと関連部品は `frontend/providers/` に置く（例: `NavigationGuardProvider`、`GuardedLink`）。feature間の依存方向は `AGENTS.md` に従う。
- イベント props は `onXxx`（`onTogglePoint`、`onPaceChange`、`onOpenChange`）。boolean は `is/can/show/has` か HTML 属性名（`disabled`）。
- テストは対象と同じディレクトリに `Xxx.test.tsx`。page のテストは `page.test.tsx`。Story は `AGENTS.md` の方針に従って必要な場合だけ作り、対象と同じディレクトリに `Xxx.stories.tsx` を置く。title は `UI/<Component>`、`App UI/<Component>`、`Features/<Feature>/<Component>`。
- import は `~/`。同じ feature 内は相対パス（`../api/useCreateRouteDraft`）でもよい（現状 route feature はこの形）。
