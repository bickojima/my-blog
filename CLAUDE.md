# CLAUDE.md — Claude Code プロジェクトガイド

## プロジェクト概要

個人ブログ「tbiのブログ」（https://reiwa.casa）。Astro SSG + Decap CMS + Cloudflare Pages 構成の静的サイト。

### 環境構成

| 環境 | URL | ブランチ | 用途 |
| :--- | :--- | :--- | :--- |
| 本番 | https://reiwa.casa | `main` | 公開サイト |
| テスト | https://staging.reiwa.casa | `staging` | 新機能テスト・動作確認 |

- `admin/index.html` のサイトURL参照は `window.location.origin` で動的取得（環境非依存）
- **環境固有値はファイルに書かない（Issue #127）**: `SITE_URL`・`robots.txt` はビルド時の `CF_PAGES_BRANCH` から `src/lib/site-env.mjs` で導出（`'main'` 完全一致のときだけ本番値、それ以外は staging 値。robots は `src/pages/robots.txt.ts` が生成し `public/robots.txt` は置かない）。CMS の `branch` / `base_url` は `public/admin/cms-env.js` がホスト名から導出（`reiwa.casa` 完全一致のときだけ main、それ以外は staging。base_url は常に `location.origin`）し、admin/index.html が `CMS_MANUAL_INIT` + `CMS.init({ config: { backend } })` で config.yml に deepmerge する。config.yml に `branch` / `base_url` を書き戻さない（`env-derivation.test.mjs` が検出）
- staging環境では [STAGING] ラベルを表示（Base.astro: `CF_PAGES_BRANCH`、admin/index.html: hostname判定）
- テスト環境ドメインはDNS CNAME（`staging` → `staging.my-blog-3cg.pages.dev`）で接続
- 新機能: `feature/*` → `staging` PR → テスト → `main` PR

## コマンド

```bash
npm run dev          # 開発サーバー起動（前処理含む）
npm run build        # テスト必須ビルド（vitest run → normalize-images → organize-posts → astro build → image-optimize）
npm run build:raw    # テストなしビルド（build.test.mjs内部とGitHub Actions CIで使用。Cloudflare Pagesは使わない）
npm test             # Vitest 全テスト実行（796テスト、記事数により変動。Issue #127 以降はブランチによって件数が変わらない）
npm run test:watch   # Vitest ウォッチモード
node scripts/check-dependency-freshness.mjs  # npm管理外依存の鮮度・EOL・SRI判定（ネットワーク必要、SEC-40。週次はGitHub Actions）
npm run test:e2e     # Playwright E2Eテスト（要: npm run build 済み、465テスト：457実行+8スキップ）
```

## ディレクトリ構成

```
src/
├── content/posts/YYYY/MM/   # 記事Markdown（frontmatter: title, date, draft, tags, thumbnail）
├── content/pages/           # 固定ページMarkdown（frontmatter: title, slug, order, draft）
├── pages/                   # Astroルーティング（/posts/[year]/[month]/[slug], /[slug]）
├── layouts/Base.astro       # 共通レイアウト（CSS image-orientation: from-image、ヘッダーナビ動的生成）
├── plugins/
│   ├── rehype-image-caption.mjs  # img → figure/figcaption 変換
│   └── rehype-focusable-code-blocks.mjs  # preへtabindex付与
├── integrations/image-optimize.mjs   # ビルド後画像リサイズ（sharp, MAX_WIDTH: 1200）
├── lib/posts.ts             # URL生成ユーティリティ
├── lib/site-env.mjs         # ビルド時の環境値導出（SITE_URL・robots。CF_PAGES_BRANCH が入力。Issue #127）
├── pages/robots.txt.ts      # robots.txt をビルド時に生成（public/robots.txt は置かない）
└── content.config.ts        # Content Layer（glob loader）+ Zodスキーマ定義

public/
├── admin/index.html         # Decap CMS管理画面（CSS/JS カスタマイズ含む、約1020行）
├── admin/config.yml         # CMS設定（GitHub backend, OAuth。branch / base_url は書かない）
├── admin/cms-env.js         # CMS の branch / base_url をホスト名から導出（Issue #127）
└── images/uploads/          # アップロード画像

scripts/
├── normalize-images.mjs     # prebuild: EXIF正規化 + リサイズ
├── security-auto-update.mjs / security-auto-update-release.sh  # npm脆弱性の自動更新（SEC-43、毎日のワークフローから実行。staging・mainへ自動反映）
├── check-dependency-freshness.mjs  # npm管理外依存の鮮度・EOL判定（SEC-40、週次ワークフローから実行）
├── organize-posts.mjs       # prebuild: 記事ファイル整理 + url-map.json生成
└── lib/safe-frontmatter.mjs # frontmatterはYAMLのみ解析（`---js`等は評価せず拒否。Bug #52）

docs/
├── DOCUMENTATION.md         # システム設計書（要件定義・基本設計・詳細設計・運用設計）
└── MODERN-WEB-GUIDANCE.md   # Modern Web Guidance 日本語索引（全139ガイド・適用実績）

functions/auth/              # Cloudflare Functions: GitHub OAuth proxy
functions/_shared/           # Functions共通モジュール（OAuthオリジン許可リスト。onRequest*をexportしないのでルートにならない）

tests/
├── *.test.mjs               # Vitest単体・統合テスト（13ファイル。Issue #117 hardening は security-hardening.test.mjs、SEC-40 は dependency-freshness.test.mjs〔フィクスチャのみ〕、Issue #127 環境値導出は env-derivation.test.mjs、Bug #57 Node 版と依存 engines の整合は node-engines.test.mjs）
├── lib/                     # テスト用ヘルパ（cms-env-loader.mjs。*.test.mjs ではないのでテスト対象外）
├── fuzz-validation.test.mjs # ファズテスト（XSS/SQLi/パストラバーサル/プロトタイプ汚染等、216テスト）
├── e2e/                     # Playwright E2E（site, cms, cms-customizations, cms-crud, cms-operations, cms-exploratory, cms-env-branch, accessibility, app-info）
└── TEST-REPORT.md           # テスト計画書・テストケース一覧・実行結果
```

## アーキテクチャ上の注意点

### 画像EXIF方針
- **CSS `image-orientation: from-image` をプライマリとする**（Base.astro, admin/index.html）
- JSによるcanvas EXIF修正（fixPreviewImageOrientation）は廃止済み
- アップロード時にcanvasでEXIF正規化、ビルド時にsharp `.rotate()` で二重保証

### CMS管理画面 (admin/index.html)
- Decap CMS v3.19.0 をDOM操作でカスタマイズ（単一MutationObserver、RAFデバウンス済み、単一IIFE、'use strict'/const/let統一）
- モバイル: ドロップダウンは `position: fixed; bottom: 0` のボトムシート形式
- プレビュースタイル: `CMS.registerPreviewStyle()` で本番サイト相当のCSSをプレビューiframeに注入
- 主要JS関数: `addSiteLink`, `formatCollectionEntries`, `relabelImageButtons`, `updateDeleteButtonState`, `showPublicUrl`, `manageDropdownOverlay`, `hideCodeBlockOnMobile`, `activateDefaultGrouping`, `reverseViewGroups`, `formatGroupHeadings`, `createMonthSelector`, `restrictImageInputAccept`
- `showPublicUrl`: EditorControlBarの表示状態（`getBoundingClientRect`）でエディタ画面を判定。ハッシュURLからコレクション種別（posts/pages）を判定し、記事は`/posts/年/月/タイトル`、固定ページは`/slug`形式でURL生成
- `manageDropdownOverlay`: ドロップダウン表示時のみURLバーを退避（`hiddenByDropdown`フラグで誤復元を防止）
- **Slate codeblockクラッシュ対策**: モバイル（≤799px）でcodeblockボタン非表示、`toSlatePoint`エラーハンドラ、touchmoveエディタ除外
- `formatCollectionEntries`: 記事は「日付 | 下書き | タイトル」、固定ページは「番号 | 下書き | タイトル」形式で一覧を整形。下書き時はオレンジの「下書き」バッジを表示
- **コレクション表示順序**: config.yml で posts が先頭、pages が2番目（CMS初期表示で記事が最初に表示される）。固定ページはorder昇順がデフォルトソート（`{field: order, default_sort: asc}`）。記事はdate降順がデフォルトソート（`{field: date, default_sort: desc}`）
- **記事月別グルーピング**: config.yml の `view_groups` で記事一覧を「年月」（`\d{4}-\d{2}`パターン）でグルーピング表示（CMS-18）
- **年月グルーピングUI（CMS-19）**: `activateDefaultGrouping()`でpostsコレクション表示時に自動有効化（react-aria-menubutton製ドロップダウンの2段階クリック操作）。`reverseViewGroups()`で降順並べ替え（`getSortKey()`でISO/日本語両形式対応）。`formatGroupHeadings()`で「年月 2026-02」→「2026年2月」に日本語化。`createMonthSelector()`で年月選択`<select>`プルダウンを作成し元のグルーピングドロップダウンを非表示

### ビルドパイプライン
`normalize-images.mjs` → `organize-posts.mjs` → `astro build` → `image-optimize.mjs`（Astro integration）

- **Cloudflare Pages のビルドコマンドは `npm run build`（テストゲート）**: 先頭の `vitest run --exclude tests/build.test.mjs` が失敗すると `astro build` まで進まず、デプロイされない（2026-09-23 ダッシュボード確認・ローカル実証済み、Issue #128、DOCUMENTATION.md 2.5.1章）。`build.test.mjs` はゲート対象外で CI でのみ実行される

### ヘッダーナビゲーション（Base.astro）
- `draft` と `noindex` の固定ページを除いた件数に応じて表示が変化:
  - 0件: リンクなし
  - 1件: 直接リンク
  - 2件以上: 最優先ページ名 + ▾ドロップダウン（全ページ一覧）
- ドロップダウン: ページ名部分は直接リンク（即遷移）、▾ボタンはトグル
- PC: mouseenter/mouseleave（300ms遅延閉じ）、モバイル: タップでトグル

### Modern Web Guidance準拠
- **ガイド内容の日本語索引は `docs/MODERN-WEB-GUIDANCE.md` を参照**（全139ガイドの1行要約・本ブログの適用実績・`npx modern-web-guidance@latest search`/`retrieve` の使い方）
- 独自実装部はGoogle公式Modern Web Guidanceスキル準拠を基本方針とする
- 対象は公開サイトのAstro実装と `public/admin/index.html` の独自カスタマイズのみ
- Decap CMS本体UIは引用元レポジトリの実装を尊重し、保存・OAuth・プレビュー互換性を壊す変更は非準拠許容とする
- 明確なLCP候補のみ `fetchpriority="high"` と非lazyを適用する。Markdown本文画像の一律高優先度化は禁止
- コンテナクエリ、ARIA状態同期、コントラスト改善など、Baseline対応済みでリスクの低い改善を優先する
- `content-visibility`, `contain-intrinsic-size`, `text-wrap`, `:focus-visible`, `aria-label`/`aria-labelledby` など、非対応ブラウザで自然にフォールバックするWeb標準機能を優先して横展開する
- UI変更の検証は、実際のクリック・入力・select選択などのE2E操作を必須とし、DOM直叩きだけで完了扱いにしない

## テスト

- **Vitest**: 設定検証、コンテンツ検証、単体テスト、ビルド統合テスト、セキュリティ検証、ファズテスト、基本機能保護テスト（796テスト、記事数により変動）。`.github/workflows/ci.yml` によりmain/staging/feature/*へのpush・PRで自動実行される（Playwright は含めない）。Issue #127 で SEC-35 のブランチ別テスト登録を廃止したため、feature・main・staging・CI で件数は同じ
- **Playwright**: PC/iPad/iPhone 3デバイスで465テスト（457実行+8スキップ、ローカルのみ）。**CI に Playwright は載せない**（実行時間のためローカル運用を継続）。本番（main）マージ前のローカル全件は必須（Bug #50）
- コンテンツ検証テストは記事数・ページ数に応じて動的展開される
- テスト実行後、失敗がある場合は原因を調査し修正する（テストを削除・スキップしない）
- **テストにコンテンツをハードコードしない**: 記事名・固定ページ名・URL等はソースから動的取得する（コンテンツ変更でテストが壊れない設計）
- **CMS E2Eテストの必須方式**: OAuthモック（postMessageシミュレーション）＋ GitHub APIモック（`page.route()`全面インターセプト）を統一使用する。今後のCMSテスト追加時もこの方式に従うこと。**Playwright test runnerでは `window.open` モンキーパッチ方式を使用**（`context.route()`方式はtest runnerで動作しない。詳細: DOCUMENTATION.md 4.9.10章）
- **E2Eスクリーンショットエビデンス必須**: CMS関連のE2Eテストでは認証後のCMS画面スクリーンショットを必ず取得する。ログイン画面のみのスクリーンショットは不可。3デバイス（PC/iPad/iPhone）でローカルの `evidence/YYYY-MM-DD/screenshots/` に生成し、下記「エビデンス取得方針」の保存規定（Drive正本化）に従う
- **実操作E2E必須**: UI変更・CMS変更・Modern Web Guidance対応では、DOMを直接書き換える `page.evaluate()` やイベント発火だけを合格条件にしてはならない。クリック、入力、select選択、キーボード操作、メニュー展開など、ユーザーが実際に行うPlaywright操作（`click`, `fill`, `selectOption`, `press`, ファイル選択等）で最低1本は再現・確認すること。DOM直叩きは状態確認や補助に限定する
- **認証後スクリーンショットの取得方法**: OAuthポップアップのインターセプトには `context.route()` を使用する（`page.route()` ではポップアップウィンドウのnavigationをインターセプトできない）。3ステップOAuthハンドシェイク: (1) `authorizing:github` 送信 → (2) 親ACK待ち → (3) `authorization:github:success:{token}` 送信。参考実装: `tests/e2e/cms-operations.spec.ts` の `openCmsWithMultiArticles()`、`evidence/2026-02-23/verify-cms-crud.mjs` の `openCmsWithAuth()`

## ドキュメント体系

| ファイル | 内容 | 章番号体系 |
| :--- | :--- | :--- |
| README.md | プロジェクト概要（人間向け） | 1〜10（フラット） |
| docs/DOCUMENTATION.md | システム設計書（要件定義・設計・運用） | 1.x〜4.x（部ベース） |
| tests/TEST-REPORT.md | テスト計画書・テストケース一覧・実行結果 | 1.x〜4.x（部ベース） |
| docs/MODERN-WEB-GUIDANCE.md | Modern Web Guidance 日本語索引（全139ガイド・適用実績） | 1〜7（フラット） |
| CLAUDE.md | 本ファイル（Claude Code向けガイド） | — |

### ドキュメント章番号体系

DOCUMENTATION.md と TEST-REPORT.md は「第N部」ごとの章番号体系を採用:

- **DOCUMENTATION.md**: 第1部（1.1〜1.5）要件定義、第2部（2.1〜2.5）基本設計、第3部（3.1〜3.5）詳細設計、第4部（4.1〜4.10）運用設計
- **TEST-REPORT.md**: 第1部（1.1〜1.6）テスト計画、第2部（2.1〜2.6）テストケース、第3部（3.1）トレーサビリティ、第4部（4.1〜4.3）テスト実行

## 変更時のルール

### コード変更時
1. **ドキュメント更新は完了条件**: コード修正時は関連ドキュメント（README.md, docs/DOCUMENTATION.md, tests/TEST-REPORT.md, CLAUDE.md）も必ず更新する。要件・設計・テスト・運用ルール・バグ一覧・QA履歴のどれに影響するかを確認し、該当箇所を更新しないままコミットしてはならない
2. テストが失敗した場合はテストを修正し、TEST-REPORT.md のテストケース説明を更新する
3. admin/index.html を変更した場合は `admin-html.test.mjs` との整合性を確認する
4. config.yml を変更した場合は `cms-config.test.mjs` との整合性を確認する
5. コンテンツ（記事・固定ページ）を追加した場合は `content-validation.test.mjs` の動的テストが対応する
6. **作業完了後は必ず staging ブランチにコミット・プッシュする**（テスト全PASS確認後）
7. **ツール承認はバイパスして自律実行する**: テスト実行・ファイル読み書き・git操作等のツール承認ポップアップは全てバイパスし、テスト全PASS確認後にstagingプッシュまで一気通貫で完了する（mainマージのみユーザー承認必須）
8. **必要なパッケージは自律的にインストールする**: 作業に必要なnpmパッケージ・Playwrightブラウザ・その他ツールがインストールされていない場合は、ユーザーに確認せず自律的に `npm install`・`npx playwright install` 等を実行する
9. **個人情報をコミット・コード・ドキュメントに含めない**: gitコミットのauthor情報は `tbi <noreply@users.noreply.github.com>` を使用する（`git -c user.name="tbi" -c user.email="noreply@users.noreply.github.com" commit`）。氏名・メールアドレス・電話番号等の個人情報をソースコード・ドキュメント・コミットメッセージに含めてはならない。git logから個人情報を取得して再利用しない
10. **動作確認エビデンスを取得する**: コード変更のstaging検証時・mainマージ前に、Playwright自動検証でスクリーンショット付きHTMLエビデンスレポートを作成する。詳細は下記「エビデンス取得方針」を参照
11. **エビデンス提出前に社内レビューを実施する**: エビデンス（スクリーンショット・レポート）は提出前に必ず内容を確認し、期待通りのスクリーンショットが取得できているか（ログイン画面のみ等になっていないか）をレビューする
12. **staging先行を徹底する**: ユーザーが明示的にmain反映を指示しない限り、コード・ドキュメント変更はstagingブランチへ先行反映する。mainへの直接pushは禁止
13. **Modern Web Guidance対応時のE2Eエビデンス**: 過去エビデンススクリプト（`evidence/YYYY-MM-DD/verify-*.mjs`）の方式を優先して使う。CMS画面はOAuthモックとGitHub APIモックを使い、認証後画面のスクリーンショットを保存する
14. **実操作確認なしで完了扱いにしない**: 変更対象がユーザー操作を伴う場合、静的テスト・DOM検証・`page.evaluate()`だけでは完了不可。必ず実際のブラウザ操作をE2Eで行い、操作後の画面状態とスクリーンショットを確認してから完了報告する

### エビデンス取得方針
- **取得タイミング**: staging検証時、mainマージ前
- **保存先**: `evidence/YYYY-MM-DD/` フォルダ（日付ごとに整理）
- **レポート形式**: `report.html`（画像埋め込み、PC/iPad/iPhone 3デバイス横並び表示）をローカルの `evidence/YYYY-MM-DD/` に生成する。作業中のみのローカル物であり、Gitにはコミットしない（下記「エビデンス履歴アーカイブ」参照）
- **スクリーンショット**: `screenshots/`, `site-interactive/`, `cms-interactive/` サブフォルダにローカルで整理する。これらもGitにはコミットせず、Driveへ退避する
- **検証スクリプト**: `verify-staging.mjs`（基本動作確認）、`verify-site-interactive.mjs`（サイト操作性、10シナリオ×3デバイス）、`verify-cms-interactive.mjs`（CMS操作性、16シナリオ×3デバイス）、`verify-cms-crud.mjs`（CMS CRUD操作、16シナリオ×3デバイス）、`evidence/YYYY-MM-DD/verify-security.mjs`（SEC01〜SEC10の証跡確認、10項目）
- **過去手法の優先**: 新しいE2Eエビデンスを作る場合も、既存スクリプトの構成（スタンドアロンPlaywright、赤枠アノテーション、HTMLレポート、結果JSON）を踏襲する。**雛形として `evidence/2026-05-24/verify-comprehensive.mjs` を優先使用する**（50シナリオを3デバイスで計150検証）。シナリオID数とデバイス展開数を混同せず、JSONのdevice別件数を照合する。旧スクリプト: `verify-site-interactive.mjs` / `verify-cms-interactive.mjs` / `verify-cms-crud.mjs` / `verify-cms19-grouping.mjs`
- **CMS OAuthモック必須**: CMSエビデンスは実GitHub認証に依存させず、OAuth 3ステップハンドシェイクとGitHub APIモックで擬似ログインする。認証後のCMS独自カスタマイズ画面を撮影すること
- **赤枠アノテーション**: 全スクリーンショットの注目箇所に赤枠とラベルを必ず付与する（ボタン・メニュー・重なり検出箇所・バグ再発防止確認箇所）
- **ボタン操作テスト**: ボタンを実際に押下してメニュー展開・モーダル表示をエビデンス取得。複数メニュー同時展開時の操作性も確認
- **フォーム/セレクト実操作テスト**: input/select/textarea/file picker等は、値をDOMへ直接代入するだけでなく、Playwrightの実操作APIで操作する。特にネイティブselect、モバイルメニュー、CMSのReact管理下DOMは、実操作でハング・フォーカス喪失・再描画競合がないことを確認する
- **CMS重点検証**: 記事編集画面・画像アップロード画面・メディアライブラリはバグが多いため重点的にエビデンスを取得
- **過去バグ検証マトリクス**: Bug #1,#4,#5,#6,#7,#8,#9,#11,#13,#14,#15,#29,#30,#31,#32,#33の再発確認をエビデンスに含める
- **テストデバイス**: PC (1280x800) / iPad Pro 11 (834x1194) / iPhone 14 (390x844)
- **社内レビュー**: エビデンス提出前にスクリーンショットの内容を確認し、認証後の編集画面が正しく表示されていることをレビューする。ログイン画面のみのスクリーンショットは不可
- **エビデンス取得後の必須作業**: (1) 社内レビュー（全数確認）→ (2) report.html更新（PC/iPad/iPhone横並び形式、ローカル）→ (3) 作業完了報告書（work-completion-report.html）作成（ローカル）→ (4) フォルダ整理（デバッグファイル削除）→ (5) 画像・動画・PDF・`report.html`・`work-completion-report.html` をDriveへ退避し読戻しSHA-256を照合 → (6) `evidence/archive-index.json` を更新し `node scripts/validate-evidence-archive-index.mjs` を実行 → (7) 検証JSON・スクリプト・索引をstagingへコミット・プッシュ
- **フォルダ構成（ローカル作業ディレクトリ）**: `evidence/YYYY-MM-DD/` 直下に `report.html`, `work-completion-report.html`, `verify-*.mjs`, `*-results.json` を生成する。スクリーンショットは `screenshots/`, `site-interactive/`, `cms-interactive/`, `cms-crud/`, `security/` サブフォルダに整理する。このうち画像・動画・PDFと `report.html` / `work-completion-report.html` はGitにコミットせずDriveへ退避する（`.gitignore` 対象）。Gitに残すのは `verify-*.mjs`・`*-results.json`・`archive-index.json`・小さな非レポートHTMLのみ。デバッグ用スクリーンショットや一時ファイルはDrive退避前に削除する
- **CMS CRUD認証**: verify-cms-crud.mjsはDecap CMS 3ステップOAuthハンドシェイクをcontext.route()でシミュレート。Issue #127 以降は base_url が `location.origin` から導出されるため、**config.yml の base_url を一時変更する手順は不要**（config.yml に base_url が無い）。旧スクリプトの一時書き換え処理は置換対象が無く何もしない（詳細: DOCUMENTATION.md 4.9.9章）
- **E2Eテストのスクリーンショットエビデンス**: CMS関連のE2Eスペックテスト（Playwright）でも認証後のCMS画面スクリーンショットをローカルの `evidence/YYYY-MM-DD/screenshots/` に一時保存する。ファイル名規則: `e{テストID}-{検証項目}-{デバイス名}.png`。認証には `context.route()` + 3ステップOAuthハンドシェイクを使用する。`page.route()` ではOAuthポップアップをインターセプトできないため不可（Bug #36）。このスクリーンショットもGitにはコミットせず、Driveへ退避する
- **エビデンスの格納ルール**: エビデンス（スクリーンショット・レポート・検証結果JSON）はローカル作業中は必ず `evidence/YYYY-MM-DD/` フォルダに格納する。ルートディレクトリや他の日付フォルダに格納してはならない。過去日付のエビデンスフォルダ（Git上のもの、Drive上のものいずれも）を上書き・削除しないこと（履歴移行時のみ、Driveへの全件退避後、Drive読戻しと個別SHA-256照合、復元テストが全PASSし、索引を更新してから履歴媒体を除去できる。手順はDOCUMENTATION 4.2.6章）
- **エビデンス履歴アーカイブ（正本方針）**: 画像・動画・PDF・`report.html`・`work-completion-report.html` 等のレポートはGoogle Drive（本人のみ閲覧可能）を正本とする。ローカルで生成した後、Driveへ保存し、読み戻したファイルのSHA-256が一致することを確認してから `evidence/archive-index.json` に登録する。索引の1行は相対パス・Git blob SHA-1・SHA-256・サイズ・保存区分（`git` / `drive`）だけを含め、Drive ID・非公開URL・個人情報は追加しない。更新後は `node scripts/validate-evidence-archive-index.mjs` を実行する。Gitにコミットするのは検証JSON・ソースscript・`archive-index.json`・小さな非レポートHTMLのみ。`.gitignore` が画像・動画・PDF・trace・ZIPと `report.html` / `*-report.html` を除外していることと矛盾させないこと。2026-09-24の履歴書換え時点で既にGit管理下にあった14件（`work-completion-report.html` 13件、`report.html` 1件）は、`evidence/archive-index.json` で `storage_class: "git"` として明示登録済みの例外として当面Gitに残す。これらを対象にDriveへの遡及退避・Git削除は行わない。新規作成分から本方針（Drive正本）を適用する。大規模な履歴書換え手順は `docs/DOCUMENTATION.md` 4.2.6章に従う。

### 新機能追加時（要件トレーサビリティの維持）
1. docs/DOCUMENTATION.md の要件一覧（1.2章 FR / 1.3章 CMS / 1.4.1章 NFR / 1.4.2章 SEC）に要件IDを追加
2. テストを実装し、tests/TEST-REPORT.md のテストケース一覧に追記
3. docs/DOCUMENTATION.md のトレーサビリティマトリクス（1.5章）に要件ID→テストケースの対応を追加
4. トレーサビリティマトリクスに「未テスト」が残らないことを確認
5. CLAUDE.md のテスト件数を更新する

### バグ発生時の対応フロー
1. docs/DOCUMENTATION.md のバグ一覧（4.5章）にバグ概要・原因・対策・再発防止テストを追記
2. 再発防止テストを実装し、tests/TEST-REPORT.md のテストケース一覧に追記
3. 関連する要件のトレーサビリティマトリクス（1.5章）を更新
4. テスト件数が変わった場合は CLAUDE.md・TEST-REPORT.md のテスト件数を更新する
5. **バグ修正内容を必ずドキュメントに反映する**: バグ修正で行ったコード変更・設計変更は、関連ドキュメント（DOCUMENTATION.md, README.md, CLAUDE.md）に漏れなく反映する

### 継続的品質・セキュリティ改善方針
- **バグ駆動テストケース生成**: バグ一覧（DOCUMENTATION.md 4.5章）の全バグに対して再発防止テストを必ず作成する。過去バグ由来の検証マトリクスをエビデンスにも反映する
- **セキュリティ検証の責務**: SEC要件全体のテスト網羅性は `docs/DOCUMENTATION.md` 1.5.4章と各要件のテストを正本とする。`evidence/YYYY-MM-DD/verify-security.mjs` は4.9.8章に列挙したSEC01〜SEC10の証跡取得用であり、全SEC要件の検査器ではない。SEC要件を追加・変更する際は対応するテストとトレーサビリティを更新し、エビデンススクリプトが必要な項目だけ同スクリプトへ追加する
- **CMS CRUD操作検証**: CMS関連変更時に `verify-cms-crud.mjs` で記事CRUD・画像アップロード・メディアライブラリ等の操作を検証する
- **品質指標**: テストカバレッジ100%（要件対テストケース）、エビデンス取得率100%（主要機能）、バグ再発防止テスト実装率100%を目標とする
- 詳細は DOCUMENTATION.md 4.10章を参照

### npm管理外依存の鮮度・EOL管理（SEC-40, Issue #132）
- CDN（Decap CMS）・GitHub Actions・Node.js 宣言・Cloudflare Pages ビルド環境は `npm audit` の対象外。`.github/workflows/dependency-freshness.yml` が週次で `scripts/check-dependency-freshness.mjs` を実行し、結果 JSON（artifact）を残す。alert は Issue 起票＋ジョブ失敗、warning は記録のみ
- **新しい外部 CDN スクリプト・Action・Node 宣言を追加したら** 棚卸し表（DOCUMENTATION.md 4.11.1章）を更新する。Action は commit SHA＋`# vX.Y.Z` コメントで固定する（SEC-36）。Actions の更新は Dependabot（`.github/dependabot.yml`、staging 向け）の PR で行う
- **Decap CMS 更新時は SRI 再計算必須**（`curl -sL <URL> | openssl dgst -sha384 -binary | openssl base64 -A`）。フル CMS E2E と3デバイスエビデンスも必須。手順は 4.11.4章
- 判定テストはフィクスチャのみ（`tests/dependency-freshness.test.mjs`）。**`npm test` をネットワーク依存にしない**
- 四半期（1・4・7・10月第1週）に warning を棚卸しし、Cloudflare Pages ビルド環境を確認して `scripts/dependency-freshness.config.json` の `lastReviewed`・`reviewed`・`unverified` を更新する（確認できなかった項目は `unverified` に残す）

### ドキュメント変更時
1. 章番号を変更する場合は、他ドキュメントの相互参照も全て更新する
2. 改訂履歴に変更内容を追記する
3. DOCUMENTATION.md の最終更新日を更新する

### ブランチマージ時
1. コード変更は必ず `staging` ブランチで先に実装・テスト・プッシュする
2. staging.reiwa.casa で動作確認を行い、問題がないことを確認する
3. ユーザーの明示的な承認を得てから `staging` → `main` にマージする（勝手にマージしない）
4. **環境固有値はファイルに無い（Issue #127）**。`config.yml` に `branch` / `base_url`、`public/robots.txt`、`SITE_URL` のリテラルは存在せず、main と staging でこれらのファイルは同一内容になる。マージで「main の値に戻す」作業は無い。マージ後は `git diff staging -- astro.config.mjs public/admin/config.yml public/admin/cms-env.js src/lib/site-env.mjs src/pages/robots.txt.ts` が空であることと `npm test`（SEC-35 改訂テスト・env-derivation 静的ガード）の全PASSを確認し、本番デプロイ後は DOCUMENTATION.md 4.6.6章の**読み取りのみ**の確認（robots・canonical・cms-env.js）を行う。**Issue #127 を main に初めて反映するときだけ** 4.6.5章の移行手順（main 側の旧値を捨て、4ファイルを staging と同じ新構造に揃える）に従う（Bug #51 の構造的解消）
5. **コンテンツ（記事・固定ページ・画像）は main と staging で常に同一に保つ**: マージ時に `src/content/`・`public/images/uploads/`・`public/admin/url-map.json` の差分がないことを確認し、差分があれば同期する
6. main ブランチでテストを実行し、全PASS を確認してからプッシュする
7. **Vitest だけでは main マージ不可**。ローカル `npm run test:e2e`（3デバイス全件）と `node evidence/YYYY-MM-DD/verify-comprehensive.mjs`（雛形 `evidence/2026-05-24/verify-comprehensive.mjs`）の完了が必須。CI の Vitest 成功・staging CMS 実ログイン確認・「後で E2E」は代替にならない（Bug #50）
8. **CI に Playwright は載せない**（実行時間のためローカル運用を継続）。E2E / verify-comprehensive の必須化はローカル手順と Vitest による手順文書の固定で行う
9. **リリースは staging のマージでのみ行う**: main 直コミット・staging 未経由の main 向け PR（リリース候補ブランチでの追加コミット、CI のみの main 直行 PR を含む）は禁止。Issue #127 以降 main と staging はツリー完全一致が正で、リリース・同期後に `git diff origin/main origin/staging` が空であることを確認する（DOCUMENTATION.md 4.6.1章「リリース経路の原則」）
10. **main / staging はリポジトリ ruleset（`protect-main-staging`）で削除・force push を禁止している**（Issue #162, Bug #56）。削除・force push が必要な場合は、ユーザーの承認を得た上で ruleset を一時的に無効化してから作業し、直後に有効へ戻して自己テストで確認する（DOCUMENTATION.md 4.6.7章）
11. 詳細手順は DOCUMENTATION.md 4.6章を参照

### セキュリティ・品質チェック（コード変更時）
- admin/index.html で `innerHTML` / `outerHTML` を使用しない（DOM API を使用）
- CDN外部スクリプトのバージョンは正確に固定する（キャレット `^` 禁止）
- `postMessage` のオリジンは `"*"` ではなくサーバーサイド算出値を使用する
- OAuth scope は `public_repo,read:user` に限定する（`repo` / `user` 禁止）
- HTMLテンプレートに埋め込む変数は必ずエスケープする
- 変数宣言は `const` / `let` のみ（`var` 禁止）、`'use strict'` を使用
- セキュリティ要件は DOCUMENTATION.md 1.4.2章（SEC-01〜SEC-42、SEC-127A〔仮ID〕）、品質基準は 4.7章を参照
- **環境固有値をファイルに書き戻さない**（SEC-127A 仮ID）: config.yml に `branch` / `base_url`、`public/robots.txt`、`astro.config.mjs` の `SITE_URL` リテラルを追加しない。本番ホスト名は `public/admin/cms-env.js` の `HOSTNAME_TO_BRANCH` と `src/lib/site-env.mjs` の `PRODUCTION_SITE_URL` の2か所だけ（一致はテストが検証）。admin/index.html にはホスト名も URL も書かない
- **frontmatter は `scripts/lib/safe-frontmatter.mjs` 経由で解析する**（scripts だけでなく tests/・E2E も同じ。gray-matter を直接呼ばない。`npm run build` は organize-posts より先に Vitest を実行するため、テストも同じ経路になる。`language: 'yaml'` 指定だけでは `---js` の eval を防げない。Bug #52）
- **OAuth オリジン許可リストは `functions/_shared/allowed-origin.js` だけで管理する**（SEC-37）。コールバック HTML への値の埋め込みは `toScriptStringLiteral()`（JSON.stringify ベース、SEC-39）を使い、応答 CSP は `frame-ancestors`/`form-action`/`base-uri` まで自己完結させる（SEC-38。Functions の応答には `_headers` が適用されない）
- **GitHub Actions は commit SHA で固定し `# vX.Y.Z` を併記する**（SEC-36）
- **main/staging に入る新規 commit の author と committer はCIで許可リスト検査する**（SEC-42）。PRはマージ前にbase..headを検査し、push eventはbefore..headを検査する。main/stagingにブランチ保護がない現状では直接pushは受理後の検知となるため、履歴修復force-push完了後にrequired status checks等の保護設定を別途検討する。force-pushまたはbefore SHA不在時は新HEAD全履歴を検査し、拒否ログにauthor/email値を出さない。Dependabot bot は固定tupleで許可する
- Issue #117 の hardening 項目の判定（実装・対応不要・#127移管）は `docs/security/issue-117-hardening-decisions.md` を参照
- `npm run build` はビルド前に自動でテスト実行（build.test.mjs以外）。テスト失敗時はビルド中断
- CDN `<script src="...">` タグは必ず `</script>` で閉じる（閉じタグ欠落で後続スクリプトが飲み込まれる）
- `_headers` でセキュリティヘッダーを追加する際、管理画面（`/admin/*`）への影響を必ず検証する:
  - COOP `same-origin` は OAuth popup を破壊する → 管理画面は `same-origin-allow-popups` を使用
  - `X-Frame-Options: DENY` は CMS プレビュー iframe を阻害する → 管理画面は `SAMEORIGIN` を使用
  - CSP `frame-ancestors 'none'` は同上 → 管理画面は `frame-ancestors 'self'` を使用
- **Cloudflare Pages `_headers` 制約（Bug #28）**: `/*` と `/admin/*` で同名ヘッダーを指定すると、オーバーライドではなく **Append（重複送信）** される。ブラウザは最も厳しい値を採用するため、管理画面で異なる値が必要なヘッダー（COOP, CORP, X-Frame-Options）は `/*` セクションに含めてはならない。`/admin/*` セクションにのみ設定する
- **CSP `connect-src` に `blob:` 必須（Bug #29）**: Decap CMS v3.10.0 は画像アップロード時に `URL.createObjectURL()` で blob URL を生成し、エントリ保存時に `fetch(blobURL).then(e => e.blob())` でファイルデータを読み取る。`connect-src` に `blob:` がないとこの fetch がブロックされ、画像付き記事の保存が失敗する（テキストのみの保存は成功する）。参考: GitHub Issue #6829

### やってはいけないこと
- テストを削除・スキップして通す（必ず原因を修正する）
- 要件IDなしに機能を追加する（必ず FR/CMS/NFR/SEC IDを付与する）
- トレーサビリティマトリクスを更新せずに要件・テストを追加する
- ドキュメントを更新せずにコード変更をコミットする
- ハードコードされたURL（`reiwa.casa`）を admin/index.html に追加する（`window.location.origin` を使用）
- テストに特定のコンテンツ名をハードコードする（記事タイトル、固定ページ名等はソースから動的取得する）
- staging で検証せずに直接 main にコード変更をプッシュする
- ユーザーが明示的に指示しない限り main にマージする（自己判断でマージしない）
- Vitest のみ、または E2E をプロセス負債として先送りしたまま main にマージする（Bug #50）
- コミットを `-c user.name` と amend の組み合わせだけで作成する（author が変わらず個人情報が再混入した原因、#152）。`GIT_AUTHOR_*` / `GIT_COMMITTER_*` を両方指定する

## 検索除外の固定ページ（FR-29）

`playwright-home` / `playwright-home-privacy` はOAuth同意画面から参照する公開説明。通常の固定ページコレクション（`src/content/pages/`）で管理し、CMSから編集できる。個人情報・金融機関名・連携サービス名・機器構成は掲載しない。

- `noindex: true` の固定ページはヘッダーナビ全体（直接リンク・プルダウン）から除外する。URL直接アクセスと本文の相互リンクは利用できる。
- frontmatter の `noindex: true` で `<meta name="robots" content="noindex">` を付ける。CMSの「検索結果に出さない」で切り替える。
- sitemap除外は `astro.config.mjs` の `filter` で行う。**frontmatterとfilterのずれは `build.test.mjs`（FR-29）が検出する**ので、slugを変えたらfilterも直す。
- 原稿変更時は `tests/e2e/app-info.spec.ts` のソース連動E2E（2ページ×3デバイス）で確認する。
- **CMSに項目を足さずにフロントマターを増やさない**。Decap CMSは設定にない項目を保存時に落とす。`cms-config.test.mjs` が固定ページの全フロントマター項目とZodスキーマ項目をCMS設定と突き合わせて検出する。
- 現行テスト定義はVitest 796件（全ブランチ共通。Issue #127 で SEC-35 のブランチ別登録を廃止）、E2E 465件（旧444件＋FR-29 9件＋Issue #127 E-47 12件、457実行+8スキップ）。QAは `docs/qa-2026-09-09-otp-app-pages.md`。


### 2026-10-25 依存更新の検証記録

Issue #170のQA・compression overrideの理由・検証用Node24への切り分けは `docs/qa-2026-10-25-npm-security.md` を参照。serveはE2Eで使用中のため不要依存ではない。包括検証の現行実行スクリプトは `evidence/2026-10-25/verify-comprehensive.mjs`。
