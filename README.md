# My Blog

Astro + Decap CMS によるブログサイト。Cloudflare Pages でホスティングしている。

## 改訂履歴

| 版数 | 日付 | 内容 |
| :--- | :--- | :--- |
| 1.0 | 2026-02-15 | 初版作成 |
| 1.1 | 2026-02-15 | カテゴリ記載を削除しタグ構造に更新、ドキュメント体系セクション追加、章番号付与 |
| 1.2 | 2026-02-15 | EXIF画像回転修正、ドロップダウンボトムシート化、公開URLバーhashchange対応、E2Eテスト導入（Playwright）、CLAUDE.md追加 |
| 1.3 | 2026-02-20 | 本番/テスト環境分離（staging.reiwa.casa）、[STAGING]ラベル表示、CMS URL動的化、テスト環境セクション追加 |
| 1.4 | 2026-02-20 | 固定ページシステム導入（pages コレクション、プロフィールページ、ヘッダーナビ） |
| 1.5 | 2026-02-21 | 章番号再構成、セクション順序修正、テスト件数更新 |
| 1.6 | 2026-02-21 | マージ手順リファレンス追加、テスト件数更新（243テスト） |
| 1.7 | 2026-02-21 | 固定ページ下書きバッジ・デフォルトソート追加（CMS-16）、config.ymlスキーマ検証テスト追加、テスト件数更新（245 Vitest + 240 E2E） |
| 1.8 | 2026-05-22 | Modern Web Guidance準拠対応をstaging先行反映（先頭サムネイルLCP優先度、コンテナクエリ、ナビARIA状態同期、CMS独自プレビュースタイルのコントラスト改善） |
| 1.9 | 2026-06-11 | Modern Web GuidanceレビューF-1〜F-10対応（描画最適化範囲、キーボード操作、タップ領域、CMS/本文/コードブロックa11y、画像属性） |
| 1.10 | 2026-07-04 | ドキュメント整理: テスト件数を実測に更新（562 Vitest + 432 E2E）、プロジェクト構成を最新化（E2E 7ファイル・rehypeプラグイン・evidence/）、参考リンクの章配置を修正 |
| 1.11 | 2026-07-04 | 個人ブログ化ロードマップ（site/canonical, OGP, RSS, サイトマップ, タグ一覧, 前後記事ナビ, ダークモード, ページネーション）実装。robots.txtのstaging誤設定（Bug #41）とページネーション重複コンテンツ（Bug #42）を修正。テスト件数585 Vitest + 444 E2Eへ更新 |
| 1.12 | 2026-07-05 | ライトモード本文リンクのコントラスト比不足（Bug #43、WCAG AA未達）を修正。テスト件数586 Vitestへ更新 |
| 1.13 | 2026-08-11 | Issue #97の本番残作業を完了。Vitestの探索範囲逸脱（Bug #46）とCMS E2Eの日付入力タイムアウト（Bug #47）を修正し、回帰テストを追加。テスト件数588 Vitest + 444 E2Eへ更新 |
| 1.14 | 2026-08-11 | Issue #97の反映実績を確定。staging PR #98、main PR #99を順にマージし、mainのGitHub Actions・Cloudflare Pages成功、本番27/27・認証済みCMS 3/3のデプロイ後再確認、Issueクローズを記録 |
| 1.15 | 2026-09-07 | Modern Web Guidance 日本語索引（`docs/MODERN-WEB-GUIDANCE.md`）を新規作成。全139ガイドの1行要約、人間向け閲覧手順、本ブログの適用実績と検討候補を整理。コード変更なし |
| 1.16 | 2026-09-09 | FR-29: 個人用アプリの紹介・Gmailプライバシーページを固定ページとして追加。CMSから編集でき、検索結果には出さない（noindex・sitemap除外） |
| 1.17 | 2026-09-09 | FR-29: noindex固定ページをヘッダーナビから除外。2ページの公開URLとCMS編集は維持 |
| 1.18 | 2026-09-20 | 未使用依存 `decap-cms-app` を削除。Astro 5.18.2 を 7.3.3 へアップ（Content Layer glob loader）。本番CMS CDNを Decap CMS `3.10.0` から `3.16.2` へ更新（SRI再計算） |
| 1.19 | 2026-09-20 | SEC-31/SEC-32 の自動回帰テスト追加に合わせ Vitest 件数を 624→631 に更新 |
| 1.20 | 2026-09-20 | Bug #50: 本番マージ前のローカル E2E 全件と verify-comprehensive.mjs を必須化。CI に Playwright は載せない。Vitest 631→635 |
| 1.21 | 2026-09-20 | Issue #117 項目2/12: CI `contents: read`、無効な `.assetsignore` 削除。Vitest 635→638 |
| 1.22 | 2026-09-23 | Issue #117 hardening: frontmatter を YAML のみに限定（Bug #52）、Actions の SHA 固定（SEC-36）、OAuth 許可リスト単一化（SEC-37）、コールバック CSP 自己完結（SEC-38）、埋め込み値の JSON.stringify リテラル化（SEC-39）。Vitest 639→668（main・staging 671） |
| 1.23 | 2026-09-23 | Issue #132: npm管理外依存（Decap CMS CDN・GitHub Actions・Node.js・Cloudflare Pages ビルド環境）の鮮度・EOL・SRI を週次ワークフローで判定（SEC-40）。Dependabot（github-actions、staging 向け）追加。Vitest feature 695 / main・staging 698 |
| 1.24 | 2026-09-23 | Issue #127: 環境固有値（SITE_URL・robots.txt・CMS の branch/base_url）をファイルから削除し、ビルド時 `CF_PAGES_BRANCH`／実行時ホスト名から導出。main と staging の環境差分ゼロ（Bug #51 の構造的解消）。Vitest 751（全ブランチ共通）、E2E 465 |
| 1.25 | 2026-09-23 | Issue #130: SEC-41として管理画面CSPのCloudflare Insights遮断を維持し、実ホストの編集・入力・preview・モック保存操作を3デバイスで検証（54/54 PASS）。Vitest 754、E2E 465 |
| 1.26 | 2026-09-24 | #90/#131 履歴移行完了: 大容量エビデンスをDriveへ退避し、公開索引・復元方針を整備。25 headsをatomic更新し、refs/CI/fresh clone/Pages postflightを確認。118 read-only PR refsの残存を明記 |
| 1.27 | 2026-09-24 | Issue #153: Decap CMS 3.16.3 と Node.js 22.23.3 へ更新（SRI再計算、監視fixture・仕様書更新）。T07/T50の既存データ表示を必須化し、3デバイス包括E2E 150/150 PASS。Vitest 762、E2E 465 |
| 1.28 | 2026-09-24 | Bug #55: Node.js 22.23.3 は公開直後で Cloudflare Pages の node-build (asdf) に定義が無く、staging の Pages ビルドが `node-build: definition not found` で失敗した。`.nvmrc`・`engines` を node-build に定義済みの `22.23.2` へ戻し、依存鮮度チェック（SEC-40）に猶予期間（`nodePatchGraceDays: 14`日）を追加して公開直後のパッチを追従不要と誤判定しないようにした。Vitest 762→765 |
| 1.29 | 2026-09-24 | Issue #154: Cloudflare Pages ビルド環境の残っていた未確認項目（Build system version 等）をダッシュボードのスクリーンショットで確認し、`scripts/dependency-freshness.config.json` の手動確認項目を全て `reviewed` に更新（`unverified` 空）。依存鮮度チェック実行で該当項目の warning が解消したことを確認。Vitest 765件（変更なし） |
| 1.30 | 2026-09-24 | Issue #162: staging自動削除事故（Bug #56、リリースPR #161マージ時に`delete_branch_on_merge`で発生、復旧済み）の恒久対策としてGitHubリポジトリruleset `protect-main-staging`を作成・有効化（main/staging の削除・force push禁止）。自己テストで削除・force push拒否とCMS相当コミットの成功、リリースPRマージ後のhead残存を確認。Vitest 765件（変更なし） |
| 1.31 | 2026-12-03 | npm の脆弱性3件（cross-spawn critical ほか）を lockfile 更新で解消し、astro 7.4.14 の要求に合わせ Node.js を 22.23.5 へ更新（Bug #57）。`tests/node-engines.test.mjs` を追加。Vitest 796件 |
| 1.32 | 2026-12-08 | Issue #178: Decap CMS を 3.16.3 → 3.19.0 へ更新（SRI 再計算）。3.19.0 は OAuth コールバック検証（GHSA-h6vp-4qr8-gvh5）とエントリカード画像の CSS 混入（GHSA-x5xc-5mj7-9vvw）の修正を含む（前者は本サイト非該当） |
| 1.33 | 2026-12-08 | Issue #179: Node.js 26.14.0・Playwright 1.65.0 へ更新。npm 脆弱性の自動更新と版揃え（playwright-home で実行、SEC-43）を追加 |
| 1.34 | 2026-12-11 | css-what の脆弱性（astro → svgo 経由、moderate 4件）を `overrides` で 8.1.0 以上に上げて解消。QA: `docs/qa-2026-12-11-css-what.md` |

詳細なシステム変更履歴は [DOCUMENTATION.md](docs/DOCUMENTATION.md) を参照。

---

## 1. プロジェクト概要

- **本番URL**: https://reiwa.casa
- **テストURL**: https://staging.reiwa.casa（`staging` ブランチ）
- **管理画面**: https://reiwa.casa/admin（テスト: https://staging.reiwa.casa/admin）
- **認証方式**: GitHub OAuth（本番・テスト各環境に専用OAuth App）
- **CMS**: Decap CMS v3.19.0

アプリ案内（FR-29）: `/playwright-home/` と `/playwright-home-privacy/`。
CMSの固定ページ（`src/content/pages/`）で管理する。`noindex: true` の固定ページはヘッダーナビにも表示しない。要件・Google登録値は [QA記録](docs/qa-2026-09-09-otp-app-pages.md)。

## 2. システム構成図

```
┌─────────────────────────────────────────────────────┐
│                   Cloudflare Pages                   │
│                                                      │
│  ┌──────────┐   ┌──────────────────┐                │
│  │ 静的サイト │   │ Cloudflare       │                │
│  │ (dist/)   │   │ Functions        │                │
│  │           │   │ ┌──────────────┐ │                │
│  │ index.html│   │ │ /auth        │ │  ┌──────────┐ │
│  │ posts/    │   │ │ /auth/callback│─┼─→│ GitHub   │ │
│  │ tags/     │   │ └──────────────┘ │  │ OAuth API│ │
│  │ admin/    │   │                  │  └──────────┘ │
│  │ images/   │   │                  │                │
│  └──────────┘   └──────────────────┘                │
│        ↑                                             │
└────────┼─────────────────────────────────────────────┘
         │ デプロイ
┌────────┴─────────────────────────────────────────────┐
│                  ビルドパイプライン                     │
│                                                      │
│  1. normalize-images.mjs  → EXIF回転正規化            │
│  2. organize-posts.mjs    → 記事ファイル整理            │
│  3. astro build           → 静的ページ生成              │
│  4. image-optimize.mjs    → 画像圧縮・リサイズ          │
└──────────────────────────────────────────────────────┘
```

## 3. プロジェクト構成

```
my-blog/
├── functions/                    # Cloudflare Functions（OAuth認証）
│   ├── _shared/
│   │   └── allowed-origin.js     # OAuthオリジン許可リスト（両エンドポイント共通、ルートにならない）
│   └── auth/
│       ├── index.js              # 認証開始エンドポイント
│       └── callback.js           # コールバック処理
├── public/
│   ├── admin/
│   │   ├── index.html            # 管理画面（UIカスタマイズ含む。CMS_MANUAL_INIT + CMS.init）
│   │   ├── cms-env.js            # CMS の書き込み先 branch / base_url をホスト名から導出（Issue #127）
│   │   └── config.yml            # Decap CMS設定（branch / base_url は書かない）
│   ├── images/uploads/           # アップロード画像
│   ├── _headers                  # Cloudflare Pagesカスタムヘッダー
│   ├── _redirects                # リダイレクト設定
│   ├── favicon.svg / favicon.ico # ファビコン
├── scripts/
│   ├── lib/safe-frontmatter.mjs  # YAML限定のfrontmatter解析（`---js`等を拒否）
│   ├── normalize-images.mjs      # EXIF回転正規化（prebuild）
│   ├── organize-posts.mjs        # 記事ファイル自動整理（prebuild）
│   ├── check-dependency-freshness.mjs  # npm管理外依存の鮮度・EOL判定（週次、SEC-40）
│   └── dependency-freshness.config.json # 同・閾値と手動確認項目
├── src/
│   ├── content/posts/            # 記事（yyyy/mm/ディレクトリ構造）
│   ├── content/pages/            # 固定ページ（profile.md 等）
│   ├── components/
│   │   └── ArchiveNav.astro      # アーカイブナビゲーション
│   ├── integrations/
│   │   └── image-optimize.mjs    # ビルド時画像最適化
│   ├── plugins/
│   │   ├── rehype-image-caption.mjs  # 画像キャプションプラグイン
│   │   └── rehype-focusable-code-blocks.mjs  # コードブロックのキーボード到達性
│   ├── layouts/
│   │   └── Base.astro            # 共通レイアウト
│   ├── lib/
│   │   └── posts.ts              # 記事URL生成ロジック
│   ├── pages/                    # ページルーティング
│   └── content.config.ts         # コンテンツコレクション定義
├── docs/
│   ├── DOCUMENTATION.md          # システム設計書（要件定義・設計・運用）
│   └── MODERN-WEB-GUIDANCE.md    # Modern Web Guidance 日本語索引
├── tests/                        # 自動テスト
│   ├── *.test.mjs                # 単体・統合テスト（Vitest）
│   ├── e2e/                      # E2Eテスト（Playwright）
│   │   ├── site.spec.ts          # 静的サイトE2Eテスト
│   │   ├── cms.spec.ts           # CMS管理画面E2Eテスト
│   │   ├── cms-customizations.spec.ts  # CMS UIカスタマイズ検証テスト
│   │   ├── cms-crud.spec.ts      # CMS CRUD操作テスト
│   │   ├── cms-operations.spec.ts # CMS実操作テスト
│   │   ├── cms-exploratory.spec.ts # CMS探索的テスト
│   │   └── accessibility.spec.ts # アクセシビリティテスト（axe-core）
│   └── TEST-REPORT.md            # テスト仕様書
├── evidence/                     # 動作確認エビデンス（日付フォルダごと）
├── CLAUDE.md                     # Claude Code向けプロジェクトガイド
├── astro.config.mjs
├── playwright.config.ts          # Playwright設定（PC/iPad/iPhone）
├── vitest.config.ts              # Vitest設定（E2E除外）
├── package.json
└── wrangler.toml
```

## 4. コマンド

| コマンド | 説明 |
| :--- | :--- |
| `npm install` | 依存関係のインストール |
| `npm run dev` | 開発サーバー起動（localhost:4321） |
| `npm run build` | 本番ビルド（`./dist/` に出力） |
| `npm run preview` | ビルド結果のローカルプレビュー |
| `npm test` | 単体・統合テスト実行（Vitest / 762テスト〔全ブランチ共通〕、記事数により変動。ネットワーク不要） |
| `node scripts/check-dependency-freshness.mjs` | npm管理外依存の鮮度・EOL・SRI を照会し `reports/dependency-freshness/latest.json` に出力（ネットワーク必要。週次は `.github/workflows/dependency-freshness.yml`。手順は DOCUMENTATION.md 4.11章） |
| `npm run test:watch` | ウォッチモードでテスト実行 |
| `npm run test:e2e` | E2Eテスト実行（Playwright / PC・iPad・iPhone 465テスト: 457実行+8スキップ） |

## 5. 管理画面のUIカスタマイズ

`public/admin/index.html` に以下のカスタマイズを実装した。

### 5.1 モバイル対応（799px以下）

- アプリ全体のレイアウトをビューポートに収める
- サイドバーを通常フローに変更
- エディタのコントロールバーを上部固定（sticky）
- 保存・公開ボタンのタップ領域を44px以上に確保
- ドロップダウンメニューを画面下部のボトムシートとして表示（`position: fixed`）
- モーダル（メディアライブラリ等）を画面幅95%で表示
- メディアライブラリのカードグリッドを2列表示
- 画像選択ボタンを縦並び・全幅表示

### 5.2 削除ボタンのラベル改善

- エディタ内の画像「削除」ボタン → **「選択解除」**（グレー、安全な操作）
- メディアライブラリ内の削除ボタン → **「完全削除」**（赤色、危険操作を明示）

### 5.3 iOS対応

- HEIC画像アップロード時にJPEGへ自動変換されるよう、accept属性を制限
- アップロード時にcanvas APIでEXIF回転をピクセルに反映（capture phase）
- pull-to-refresh を無効化し、編集中の誤リロードを防止（Slateエディタ・CodeMirror内はtouchmove除外）
- 入力フォームのfont-sizeを16px以上に設定し、自動ズームを防止
- 画像表示は CSS `image-orientation: from-image` でEXIF回転を自動適用
- MutationObserverコールバックを`requestAnimationFrame`でデバウンスし、codeblock等の大量DOM変更による過負荷を防止

### 5.4 サイトリンク

- CMSサイドバーに「ブログを見る」リンクを表示（`window.location.origin` で動的URL）
- staging環境では「[STAGING] ブログを見る」と表示
- 新規タブで開く

### 5.5 公開URL表示

- エディタ画面の下部に公開URLをリアルタイム表示（`window.location.origin` で環境に応じたURLを生成）
- タイトル・日付フィールドの変更を監視し動的に生成
- EditorControlBarの表示状態（`getBoundingClientRect`）でエディタ画面を判定し、コレクション一覧では確実に非表示
- ドロップダウン表示中は公開URLバーを一時的に非表示（`hiddenByDropdown`フラグで誤復元を防止）

### 5.6 プレビュースタイル

- `CMS.registerPreviewStyle()` で本番サイト相当のCSSをプレビューiframeに注入
- フォント、行間、画像サイズ・角丸、コードブロック背景色など本番と同等の表示を実現

### 5.7 [STAGING]ラベル

- staging環境では以下の箇所に `[STAGING]` プレフィックスを表示:
  - **ブログサイト**: サイトタイトル・フッターに `[STAGING] tbiのブログ`（`CF_PAGES_BRANCH` 環境変数で判定）
  - **CMS管理画面**: `<title>` タグ・サイドバーリンクに `[STAGING]`（`window.location.hostname` で判定）

## 6. CMS設定

2つのコレクション「記事」と「固定ページ」で管理する。

### 記事（posts）

| フィールド | ウィジェット | 備考 |
| :--- | :--- | :--- |
| タイトル | string | 必須 |
| 日付 | datetime | YYYY-MM-DD形式 |
| 下書き | boolean | デフォルト: false |
| タグ | list | 任意 |
| サムネイル画像 | image | 任意 |
| 概要 | text | 任意 |
| 本文 | markdown | 必須 |

### 固定ページ（pages）

| フィールド | ウィジェット | 備考 |
| :--- | :--- | :--- |
| タイトル | string | 必須、ヘッダーナビのリンクテキスト |
| URLスラグ | string | 必須、半角英数字とハイフンのみ（例: `profile` → `/profile`） |
| 表示順 | number | ヘッダーナビの表示順（昇順） |
| 下書き | boolean | デフォルト: false |
| 本文 | markdown | 必須 |

## 7. ブランチ運用

```
main (本番)  ←── merge ── staging (テスト) ←── merge ── feature/*
     │                        ↑
     └── 定期マージ ──────────┘ (コンテンツ同期)
```

| ブランチ | デプロイ先 | CMS 書き込み先（ホスト名から実行時導出） | 用途 |
| :--- | :--- | :--- | :--- |
| `main` | reiwa.casa | main | 本番環境 |
| `staging` | staging.reiwa.casa | staging | テスト環境 |

- 新機能開発: `feature/*` → `staging` へPR → テスト → `main` へPR
- コンテンツ同期: `main` の記事更新を `staging` に定期マージ
- 環境固有値（`SITE_URL`・`robots.txt`・CMS の `branch` / `base_url`）はファイルに持たない。ビルド時は `CF_PAGES_BRANCH`（`src/lib/site-env.mjs`、main のときだけ本番値）、CMS は配信ホスト名（`public/admin/cms-env.js`、`reiwa.casa` のときだけ main）から導出するため、main と staging でファイル差分が無く、マージ時の値の戻しは不要（Issue #127。旧運用はマージのたびにコンフリクト解消していた。Bug #51）
- マージ手順の詳細は [DOCUMENTATION.md 4.6章](docs/DOCUMENTATION.md) を参照
- **Vitest だけでは main マージ不可**。ローカル `npm run test:e2e` 全件と `verify-comprehensive.mjs` が必須。**CI に Playwright は載せない**（Bug #50）

## 8. デプロイ

| 項目 | 本番 | テスト |
| :--- | :--- | :--- |
| ホスティング | Cloudflare Pages (Production) | Cloudflare Pages (Preview) |
| URL | reiwa.casa | staging.reiwa.casa |
| ドメイン接続 | Pages カスタムドメイン | DNS CNAME → `staging.my-blog-3cg.pages.dev` |
| ビルドコマンド | `npm run build` | `npm run build` |
| 出力ディレクトリ | `dist` | `dist` |
| 環境変数 | Production: `OAUTH_CLIENT_ID`, `OAUTH_CLIENT_SECRET` | Preview: `OAUTH_CLIENT_ID`, `OAUTH_CLIENT_SECRET`（別OAuth App） |

`npm run build` の最初のステップは Vitest（`build.test.mjs` を除く）である。テストが失敗すると `astro build` まで進まず、デプロイされない（テストゲート。詳細は設計書 2.5.1章）。

## 9. ドキュメント体系

| 文書 | 内容 |
| :--- | :--- |
| `README.md`（本文書） | プロジェクト概要・構成・コマンド |
| `docs/DOCUMENTATION.md` | システム設計書（要件定義・基本設計・詳細設計・運用設計） |
| `tests/TEST-REPORT.md` | テスト仕様書（テストケース一覧・要件トレーサビリティ） |
| `docs/MODERN-WEB-GUIDANCE.md` | Modern Web Guidance 日本語索引（全139ガイドの要約・適用実績・閲覧手順） |
| `CLAUDE.md` | Claude Code向けプロジェクトガイド（開発規約・注意事項） |

## 10. Modern Web Guidance準拠方針

ガイドの中身は英語のエージェント向けスキルとして配布されており、公式には日本語の横断的な目次がない。そのため本リポジトリでは **[docs/MODERN-WEB-GUIDANCE.md](docs/MODERN-WEB-GUIDANCE.md) に全139ガイドの日本語索引**（1行要約・本ブログの適用実績・`npx modern-web-guidance@latest retrieve` での読み方）を維持している。

Google公式Modern Web Guidanceスキル準拠を方針とし、公開サイトとCMS独自カスタマイズに限って適用する。初期ビューポート内への`content-visibility`適用を避け、キーボード操作、44pxタップ領域、識別可能な本文リンク、スクロール可能コードブロックへの到達性を維持する。Decap CMS本体UIは引用元レポジトリの実装を尊重し、保存・OAuth・プレビュー互換性の再発リスクが高い変更は非準拠許容として扱う。

## 11. 参考リンク

- [Modern Web Guidance - Chrome for Developers](https://developer.chrome.com/docs/modern-web-guidance?hl=ja)
- [Modern Web Guidance Get started](https://developer.chrome.com/docs/modern-web-guidance/get-started?hl=ja)
- [GoogleChrome/modern-web-guidance（ガイド本文）](https://github.com/GoogleChrome/modern-web-guidance/tree/main/skills/modern-web-guidance/guides)
- [Astro ドキュメント](https://docs.astro.build)
- [Decap CMS ドキュメント](https://decapcms.org/docs/)
- [Cloudflare Pages ドキュメント](https://developers.cloudflare.com/pages/)

## 12. エビデンス管理方針（#90）

`evidence/` ディレクトリはE2Eテストや機能検証のエビデンス保存用に使用します。
- 一時的な検証動画（`.mp4`, `.webm`）や試行ログ (`evidence/tmp/`) は `.gitignore` によりコミットから除外されます。
- 現行の大容量・画像付きエビデンス履歴は本人専用のGoogle Driveアーカイブに保管します。Gitには復元索引 [`evidence/archive-index.json`](evidence/archive-index.json) を置き、各履歴ペアの相対パス、Git blob SHA-1、SHA-256、サイズ、保存区分（`git` / `drive`）だけを記録します。Drive ID、共有URL、個人情報は索引に含めません。
- 復元時はDriveアーカイブの manifest と対象ファイルを取得し、SHA-256を照合してから相対パスへ展開します。画像を参照するHTMLは、参照画像を同じ相対構造で展開した後にリンク切れがないことを確認します。
- `.gitignore` は新規画像・動画・PDF・trace・ZIPと `report.html` / `work-completion-report.html` 等のレポートを除外し、検証JSON、ソースscript、小さな非レポートHTMLはGitに残します。新しい必須HTMLレポートはDriveを正本として保存し、読戻しSHA-256検証後に索引へ登録します。除外メディアをGit履歴から除去できるのはDrive読戻し・全件SHA-256・復元・HTML相対画像検査・索引更新が終わった後だけです。
- 履歴移行時は、リポジトリの全headsとtagsをバックアップし、open PRがないこと、Drive退避物の読戻し・復元検証、候補全履歴のテストと個人情報検査を終えてから履歴を書き換えます。GitHubの読み取り専用PR refsは書き換え対象外として残存リスクに記録します。
- 索引の形式検証は `node scripts/validate-evidence-archive-index.mjs` で行います。
- 履歴移行の監査数値とpostflight結果は [`docs/history-migration-2026-09-24.md`](docs/history-migration-2026-09-24.md) を参照します。


## npm依存のセキュリティ更新記録

2026-10-25の依存更新・compression override・検証環境の切り分けは [Issue #170のQA記録](docs/qa-2026-10-25-npm-security.md) を参照。更新時はauditだけでなく単体・ビルド・全E2E・包括検証を通す。
