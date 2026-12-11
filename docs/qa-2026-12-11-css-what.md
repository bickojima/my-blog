# css-what の脆弱性（astro → svgo 経由）QA 2026-12-11

| 確認 | 所有者の回答 | 日付 |
| :--- | :--- | :--- |
| playwright-home と同じ方法で直すか | 「なおして、脆弱性は動作確認okなら本番反映まで自動でok」 | 2026-12-11 |

## 事実

- `npm audit` の moderate 4件（astro / css-select / css-what / svgo）は、すべて css-what 7.0.0 の GHSA-4x64-245j-54h4・GHSA-2xp8-p559-r942・GHSA-9j36-46c5-8qff の数え上げ。
- 修正は css-what 8.1.0 だけ。svgo 4.1.0 と css-select 6.0.0 が `^7` を要求するため、astro・svgo を上げても直らない。`npm audit fix --force` の提案（astro 5.15.9 への巻き戻し）は採らない。
- メジャーへの上げになるので、SEC-43 の自動更新の対象外だった（毎日 10:05 に「手動対応が必要」で失敗していた）。同日の所有者指示「脆弱性は動作確認okなら自動更新でそろえて」を受け、同じ形の脆弱性も自動で直すようにした（実体は playwright-home。4.11.8章）。

## 対応

`overrides` に `css-what: ^8.1.0` を足した。外す条件: svgo と css-select がともに css-what 8.1.0 以上を要求する版になり、astro がそれを使うようになったとき。

## 検証

- svgo が使う API は `parse` と `isTraversal` だけ。セレクタ16種×プラグイン3種の出力48件が、7.0.0 と 8.1.0 で完全一致。
- `npm run build:raw`（main 条件）の `dist` 39ファイルが、更新前後で完全一致。公開されるファイルは変わらない。
- 回帰テスト2件を `tests/security-hardening.test.mjs` に追加（lockfile の下限、svgo のセレクタ処理）。
- Vitest 798件（staging・main の両条件）、`npm run test:e2e` 457 PASS・8 skip（465件）、包括検証 150/150 PASS。
- 包括検証の画面画像は、公開ファイルが更新前と同一のため Drive へ保管せず、索引（`evidence/archive-index.json`）も変えていない。
