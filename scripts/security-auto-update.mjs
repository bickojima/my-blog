/**
 * npm 依存の脆弱性自動更新: 計画（Issue #179, SEC-43）
 *
 * main / staging の package.json・package-lock.json を読み、`npm audit fix` の結果を検査して
 * 「自動で反映してよい lockfile」を1つ作る。パッケージのコードは実行しない（--package-lock-only --ignore-scripts）。
 *
 * 使い方: node scripts/security-auto-update.mjs --main DIR --staging DIR --out DIR [--staging-lock-author EMAIL]
 * 出力: OUT/plan.json、OUT/package-lock.json（status=update のときだけ）
 * status:
 *   ok              main に脆弱性なし
 *   update          OUT/package-lock.json を検証へ回してよい
 *   waiting         公開から PUBLISH_WAIT_HOURS 未満の版がある（翌日やり直す。通知しない）
 *   action-required 自動では直せない（メジャー・修正版なし・staging との不一致など）
 * 判定できないとき（npm audit やレジストリの失敗）は例外で終了コード1。「脆弱性なし」にはしない。
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PUBLISH_WAIT_HOURS = 6;
const BOT_EMAIL = '41898282+github-actions[bot]@users.noreply.github.com';
const REGISTRY = 'https://registry.npmjs.org/';

function parseVersion(version) {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(version));
  return m ? m.slice(1).map(Number) : null;
}

/** 'patch' | 'minor' | 'major' | 'downgrade' | 'unknown'。0.x のマイナーは互換性の約束が無いので major 扱い。 */
export function updateLevel(from, to) {
  const a = parseVersion(from);
  const b = parseVersion(to);
  if (!a || !b) return 'unknown';
  const cmp = b[0] - a[0] || b[1] - a[1] || b[2] - a[2];
  if (cmp < 0) return 'downgrade';
  if (a[0] !== b[0] || (a[0] === 0 && a[1] !== b[1])) return 'major';
  return a[1] !== b[1] ? 'minor' : 'patch';
}

const pathName = (path) => path.slice(path.lastIndexOf('node_modules/') + 'node_modules/'.length);
const nameOf = (path, entry) => entry.name || pathName(path);

/** 配置や npm の版だけで変わる目印を除いた中身。同じ版ならこれが一致するはず（npm 10 は libc を消す）。 */
function contentOf({ dev, optional, devOptional, peer, extraneous, libc, ...rest }) {
  return JSON.stringify(Object.entries(rest).sort(([a], [b]) => (a < b ? -1 : 1)));
}

/** 推移的依存: 版が下がらず、正式版からプレリリースへ移らないこと。 */
function notLower(from, to) {
  const core = (v) => String(v).split('-')[0];
  if (String(to).includes('-') && !String(from).includes('-')) return false;
  return !['downgrade', 'unknown'].includes(updateLevel(core(from), core(to)));
}

/**
 * lockfile の差分を検査する。blockers があれば自動反映しない。changes は公開時刻を確かめる版の一覧。
 * パッチ・マイナーの制限は、直接依存と vulnerable（脆弱性のあるパッケージ）に掛ける。連動して動く推移的依存には
 * 掛けない。astro はマイナー更新のたびに内部の依存がメジャーで動き、全部に掛けると 2026-12-03 の実例も直せない。
 */
export function inspectLockDiff(before, after, vulnerable = []) {
  const root = before.packages?.[''] || {};
  const strict = new Set([...vulnerable, ...Object.keys({ ...root.dependencies, ...root.devDependencies, ...root.optionalDependencies })]);
  const blockers = [];
  const changes = new Map();
  const known = new Map(); // name -> version -> {resolved, integrity}
  for (const [path, entry] of Object.entries(before.packages || {})) {
    if (!path) continue;
    const name = nameOf(path, entry);
    if (!known.has(name)) known.set(name, new Map());
    known.get(name).set(entry.version, entry);
  }
  if (before.lockfileVersion !== after.lockfileVersion) blockers.push('lockfileVersion が変わる');
  if (JSON.stringify(before.packages?.['']) !== JSON.stringify(after.packages?.[''])) {
    blockers.push('ルートの依存宣言（package.json 相当）が変わる');
  }
  for (const [path, entry] of Object.entries(after.packages || {})) {
    if (!path) continue;
    const name = nameOf(path, entry);
    if (!/^(node_modules\/(@[\w.-]+\/)?[\w.-]+)(\/node_modules\/(@[\w.-]+\/)?[\w.-]+)*$/.test(path) || path.includes('..')) blockers.push(`${path}: 想定外の場所`);
    if (name !== pathName(path) && before.packages[path]?.name !== entry.name) blockers.push(`${path}: 別名（${name}）が新しく付く`);
    const versions = known.get(name);
    const same = versions?.get(entry.version);
    if (same) {
      if (contentOf(same) !== contentOf(entry)) {
        blockers.push(`${name}@${entry.version}: 同じ版なのに中身（取得元・ハッシュ・依存など）が変わる`);
      }
      continue;
    }
    const label = `${name}@${entry.version}`;
    if (entry.link || !String(entry.resolved || '').startsWith(`${REGISTRY}${name}/-/`) || !/^sha512-/.test(entry.integrity || '')) {
      blockers.push(`${label}: npm 公式レジストリ以外、または sha512 の integrity が無い`);
    }
    if (entry.hasInstallScript && ![...(versions?.values() || [])].some((old) => old.hasInstallScript)) {
      blockers.push(`${label}: install スクリプトが新しく付く`);
    }
    let from = null;
    if (versions) {
      // 同じ場所の旧版、無ければ既存のどれか（巻き上げの移動）からパッチ・マイナーで届くこと
      const old = before.packages[path];
      const candidates = old && nameOf(path, old) === name ? [old.version] : [...versions.keys()];
      from = candidates.find((v) => (strict.has(name) ? ['patch', 'minor'].includes(updateLevel(v, entry.version)) : notLower(v, entry.version))) ?? null;
      if (from === null) blockers.push(`${name} ${candidates.join(',')} → ${entry.version}: ${strict.has(name) ? 'パッチ・マイナーの範囲を超える' : '版が下がるか、正式版でなくなる'}`);
    } else if (!parseVersion(entry.version)) {
      blockers.push(`${label}: 正式版ではない`);
    }
    changes.set(label, { name, from, to: entry.version });
  }
  return { blockers: [...new Set(blockers)], changes: [...changes.values()] };
}

/** npm audit の JSON を検査して読む。失敗時の JSON（error / message）を「0件」と読まない。 */
export function parseAudit(text) {
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('npm audit の出力を JSON として読めない'); }
  if (data?.error || data?.auditReportVersion !== 2 || !Number.isInteger(data?.metadata?.vulnerabilities?.total)
    || typeof data.vulnerabilities !== 'object') {
    throw new Error('npm audit の結果が想定の形式ではない（監査できていない）');
  }
  const names = Object.keys(data.vulnerabilities).sort();
  if (data.metadata.vulnerabilities.total !== names.length) throw new Error('npm audit の件数が一致しない');
  return names.map((name) => ({ name, severity: String(data.vulnerabilities[name].severity) }));
}

/** 公開から待機時間を過ぎていない版を返す。公開時刻が分からない版も待つ側に倒す。 */
export async function findTooNew(changes, publishedAt, now, waitHours = PUBLISH_WAIT_HOURS) {
  const tooNew = [];
  for (const { name, to } of changes) {
    const time = Date.parse(await publishedAt(name, to));
    if (!(now.getTime() - time >= waitHours * 36e5)) tooNew.push(`${name}@${to}`);
  }
  return tooNew;
}

/**
 * 計画の本体。audit(files) は脆弱性一覧、fix(files) は修正後の lockfile 文字列を返す。files = { pkg, lock }（文字列）。
 * 基準は main。前回この自動更新が staging だけ反映できた場合（stagingLockIsBot）は、staging の lockfile を候補にしてやり直す。
 * 人が staging に置いた未リリースの lockfile は本番へ出さない。
 */
export async function buildPlan({ main, staging, stagingLockIsBot = false, audit, fix, publishedAt, now = new Date() }) {
  const label = ({ name, severity }) => `${name}（${severity}）`;
  const found = await audit(main);
  const vulnerabilities = found.map(label);
  if (vulnerabilities.length === 0) return { status: 'ok', vulnerabilities, reasons: [], changes: [] };
  const stop = (reasons, changes = []) => ({ status: 'action-required', vulnerabilities, reasons, changes });
  if (main.pkg !== staging.pkg) return stop(['main と staging の package.json が違う（未リリースの依存変更がある）']);

  if (main.lock !== staging.lock && !stagingLockIsBot) return stop(['staging に未リリースの package-lock.json の変更がある']);
  const lock = main.lock === staging.lock ? await fix(main) : staging.lock;
  if (lock === main.lock) return stop([`package.json の範囲内に、公開から${PUBLISH_WAIT_HOURS}時間以上たった修正版が無い（または npm audit fix が失敗した）`]);
  const { blockers, changes } = inspectLockDiff(JSON.parse(main.lock), JSON.parse(lock), found.map(({ name }) => name));
  if (blockers.length > 0) return stop(blockers, changes);
  const remaining = (await audit({ pkg: main.pkg, lock })).map(label);
  if (remaining.length > 0 && remaining.length >= vulnerabilities.length) {
    return stop([`更新しても脆弱性が減らない: ${remaining.join(', ')}`], changes);
  }
  const tooNew = await findTooNew(changes, publishedAt, now);
  if (tooNew.length > 0) return { status: 'waiting', vulnerabilities, reasons: [`公開から${PUBLISH_WAIT_HOURS}時間未満: ${tooNew.join(', ')}`], changes };
  return {
    status: 'update', vulnerabilities, changes, lock, remaining,
    reasons: remaining.length > 0 ? [`自動更新の後も残る脆弱性: ${remaining.join(', ')}`] : [],
  };
}

export function renderMarkdown(plan) {
  // パッケージ名などはコード表記にして、Issue でのメンション・リンク化を防ぐ
  const code = (value) => `\`${String(value).replace(/[`\r\n]/g, ' ')}\``;
  return [
    '# npm 脆弱性の自動更新', '', `- 判定: **${plan.status}**`, '',
    ...(plan.vulnerabilities.length ? ['## 脆弱性（main）', ...plan.vulnerabilities.map((v) => `- ${code(v)}`), ''] : []),
    ...(plan.changes.length ? ['## 変わる版', ...plan.changes.map((c) => `- ${code(`${c.name} ${c.from ?? '（追加）'} → ${c.to}`)}`), ''] : []),
    ...(plan.reasons.length ? ['## 理由・残件', ...plan.reasons.map((r) => `- ${code(r)}`), ''] : []),
    '対応手順: docs/DOCUMENTATION.md 4.11.8章', '',
  ].join('\n');
}

function withProject({ pkg, lock }, run) {
  const dir = mkdtempSync(join(tmpdir(), 'security-auto-update-'));
  try {
    writeFileSync(join(dir, 'package.json'), pkg);
    writeFileSync(join(dir, 'package-lock.json'), lock);
    return run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function npm(args, cwd) {
  try {
    return execFileSync('npm', [...args, `--registry=${REGISTRY}`], { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 300000 });
  } catch (error) {
    // 脆弱性があると npm audit は終了コード1。中身の妥当性は parseAudit と差分検査で確かめる
    if (error.status === 1 && typeof error.stdout === 'string') return error.stdout;
    throw error;
  }
}

async function publishedAt(name, version) {
  const response = await fetch(REGISTRY + name.replace('/', '%2F'), { signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`レジストリから ${name} を取得できない（HTTP ${response.status}）`);
  return (await response.json()).time?.[version];
}

async function cli(argv) {
  const opt = (key) => {
    const i = argv.indexOf(`--${key}`);
    if (i < 0 || !argv[i + 1]) throw new Error(`--${key} が必要`);
    return argv[i + 1];
  };
  const read = (dir) => ({ pkg: readFileSync(join(dir, 'package.json'), 'utf8'), lock: readFileSync(join(dir, 'package-lock.json'), 'utf8') });
  const out = opt('out');
  const { lock, ...plan } = await buildPlan({
    main: read(opt('main')),
    staging: read(opt('staging')),
    stagingLockIsBot: argv.includes('--staging-lock-author') && opt('staging-lock-author') === BOT_EMAIL,
    audit: async (files) => withProject(files, (dir) => parseAudit(npm(['audit', '--json', '--package-lock-only'], dir))),
    fix: async (files) => withProject(files, (dir) => {
      // 公開から待機時間を過ぎた版だけで解決する（無関係な依存の新版で毎日 waiting になるのを防ぐ）。結果は findTooNew でも確かめる
      const before = new Date(Date.now() - PUBLISH_WAIT_HOURS * 36e5).toISOString();
      npm(['audit', 'fix', '--package-lock-only', '--ignore-scripts', '--no-fund', `--before=${before}`], dir);
      if (readFileSync(join(dir, 'package.json'), 'utf8') !== files.pkg) throw new Error('npm audit fix が package.json を変えた');
      return readFileSync(join(dir, 'package-lock.json'), 'utf8');
    }),
    publishedAt,
  });
  mkdirSync(out, { recursive: true });
  if (lock) writeFileSync(join(out, 'package-lock.json'), lock);
  writeFileSync(join(out, 'plan.json'), `${JSON.stringify(plan, null, 2)}\n`);
  writeFileSync(join(out, 'plan.md'), renderMarkdown(plan));
  console.log(`RESULT: ${plan.status}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  cli(process.argv.slice(2)).catch((error) => { console.error(`RESULT: FAILED ${error.message}`); process.exit(1); });
}
