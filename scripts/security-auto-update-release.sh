#!/usr/bin/env bash
# 検証済みの package-lock.json を1ブランチへ反映し、Cloudflare Pages のデプロイとサイトの応答を確かめる（SEC-43, Issue #179）。
# npm もパッケージのコードも実行しない。検証した時点からブランチが進んでいたら反映しない（翌日やり直す）。
set -euo pipefail

# 途中の git checkout で自分自身が差し替わっても影響を受けないよう、全体を読み込んでから実行する
main() {
: "${TARGET:?}" "${PLANNED_SHA:?}" "${LOCK_SHA256:?}" "${SITE:?}" "${GITHUB_REPOSITORY:?}" "${RUNNER_TEMP:?}"
case "${TARGET}" in staging|main) ;; *) echo "TARGET が不正: ${TARGET}" >&2; exit 1 ;; esac

lock="${RUNNER_TEMP}/plan/package-lock.json"
echo "${LOCK_SHA256}  ${lock}" | sha256sum -c -

git fetch --quiet origin "+refs/heads/${TARGET}:refs/remotes/origin/${TARGET}"
head="$(git rev-parse "refs/remotes/origin/${TARGET}")"
# ジョブの再実行: 前回の試行が push 済みなら、検証した版の直後の lockfile だけのコミットかを確かめて続ける
if [ "${head}" != "${PLANNED_SHA}" ] && [ "$(git rev-parse "${head}^@")" = "${PLANNED_SHA}" ] \
  && [ "$(git diff --name-only "${PLANNED_SHA}" "${head}")" = 'package-lock.json' ] \
  && [ "$(git show "${head}:package-lock.json" | sha256sum | cut -d' ' -f1)" = "${LOCK_SHA256}" ]; then
  PLANNED_SHA="${head}"
fi
if [ "${head}" != "${PLANNED_SHA}" ]; then
  echo "::error::${TARGET} が検証後に進んだため反映しない（${PLANNED_SHA} → ${head}）"
  exit 1
fi

git checkout --quiet --detach "${PLANNED_SHA}"
cp "${lock}" package-lock.json
if git diff --quiet; then
  # 前回 staging だけ反映できていた場合。デプロイと応答の確認は行う
  echo "${TARGET} は反映済み"
else
  [ "$(git diff --name-only)" = "package-lock.json" ] || { echo "::error::package-lock.json 以外が変わっている"; exit 1; }
  git -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' \
    commit --quiet -m 'fix(deps): npm の脆弱性を自動更新する（#179）' -- package-lock.json
  # --force は付けない。fetch の後に進んでいれば non-fast-forward で拒否される
  git push --quiet origin "HEAD:refs/heads/${TARGET}"
fi
sha="$(git rev-parse HEAD)"
echo "反映: ${TARGET} ${sha}"

conclusion=''
for _ in $(seq 1 "${DEPLOY_TRIES:-60}"); do
  # gh api は失敗時に応答本文を標準出力へ出す。終了コードが0のときだけ値として使う
  if out="$(gh api "repos/${GITHUB_REPOSITORY}/commits/${sha}/check-runs?check_name=Cloudflare%20Pages&filter=latest" \
    --jq '[.check_runs[] | select(.app.slug == "cloudflare-workers-and-pages")][0].conclusion // ""')"; then conclusion="${out}"; fi
  [ -z "${conclusion}" ] || break
  sleep "${DEPLOY_INTERVAL:-20}"
done
if [ "${conclusion}" != 'success' ]; then
  echo "::error::${TARGET} の Cloudflare Pages デプロイを成功と確認できない（${conclusion:-時間切れ}）"
  exit 1
fi

for path in / /admin/ /rss.xml; do
  code="$(curl -sS -o /dev/null -w '%{http_code}' --retry 5 --retry-delay 10 --retry-all-errors --max-time 30 "${SITE}${path}" || true)"
  echo "${SITE}${path} ${code}"
  [ "${code}" = '200' ] || { echo "::error::${SITE}${path} が HTTP ${code}"; exit 1; }
done
echo 'RESULT: SUCCESS'
}
main
exit 0
