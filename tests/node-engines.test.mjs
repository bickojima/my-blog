/**
 * Node.js 宣言と依存の engines.node の整合（Bug #57 の再発防止）
 *
 * Cloudflare Pages は `.nvmrc` の Node でビルドする（DOCUMENTATION.md 4.11章）。
 * astro 7.4 系は engines.node `>=22.23.4` を要求し、CLI 自身が版を照合して process.exit(1) する。
 * ローカル検証が新しい Node（例: 26 系）だと `.nvmrc` 側の不足が見えないため、
 * lockfile に入る全パッケージの engines.node を `.nvmrc` の版で満たすことをここで検査する。
 * ネットワークには出ない（リポジトリ内のファイルだけを読む）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const readJson = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));

/** "22.23.5" / "22.23" / "22" / "22.x" → [major, minor, patch]（欠けた桁は null = ワイルドカード） */
function parsePartial(v) {
  const m = String(v).trim().replace(/^v/, '').match(/^(\d+|[xX*])(?:\.(\d+|[xX*]))?(?:\.(\d+|[xX*]))?$/);
  if (!m) throw new Error(`解釈できない版: ${v}`);
  return [m[1], m[2], m[3]].map((p) => (p === undefined || /[xX*]/.test(p) ? null : Number(p)));
}

function cmp(a, b) {
  for (let i = 0; i < 3; i += 1) {
    if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1;
  }
  return 0;
}

const filled = (p) => p.map((n) => n ?? 0);

/** 1つの比較子（">=22.23.4" / "^20.19.0" / "~1.2" / "20" / "*"）を満たすか */
function satisfiesComparator(version, comparator) {
  const m = comparator.match(/^(>=|<=|>|<|=|\^|~)?\s*(.+)$/);
  if (!m) throw new Error(`解釈できない比較子: ${comparator}`);
  const [, op = '', raw] = m;
  if (raw === '*' || /^[xX]$/.test(raw)) return true;
  // プレリリース・ビルドメタデータ付きは対象外（誤判定より明示的な失敗を選ぶ）
  if (/[-+]/.test(raw)) throw new Error(`未対応の比較子（プレリリース等）: ${comparator}`);
  const part = parsePartial(raw);
  const base = filled(part);
  // 部分指定の上側境界（">22" は ">=23.0.0"、"<=22.1" は "<22.2.0" と同じ）
  const firstWild = part.indexOf(null);
  const upper = firstWild <= 0
    ? null
    : base.map((n, i) => (i < firstWild - 1 ? n : i === firstWild - 1 ? n + 1 : 0));
  const c = cmp(version, base);
  switch (op) {
    case '>=': return c >= 0;
    case '>': return upper ? cmp(version, upper) >= 0 : c > 0;
    case '<=': return upper ? cmp(version, upper) < 0 : c <= 0;
    case '<': return c < 0;
    case '^': {
      if (c < 0) return false;
      if (base[0] !== 0) return version[0] === base[0];
      if (base[1] !== 0 || part[1] === null) return version[0] === 0 && (part[1] === null || version[1] === base[1]);
      return version[0] === 0 && version[1] === 0 && version[2] === base[2];
    }
    case '~':
      if (c < 0) return false;
      return version[0] === base[0] && (part[1] === null || version[1] === base[1]);
    default:
      // 素の版（部分指定は x-range）
      return part.every((n, i) => n === null || n === version[i]);
  }
}

/** npm の engines 形式（"||" 区切り、空白区切りの AND、">= 12" のような空白入りも可）を満たすか */
export function satisfiesRange(versionStr, range) {
  const version = filled(parsePartial(versionStr));
  if (/\s-\s/.test(String(range))) throw new Error(`未対応の範囲（ハイフン範囲）: ${range}`);
  return String(range).split('||').some((alt) => {
    const tokens = alt.trim().replace(/(>=|<=|>|<|=|\^|~)\s+/g, '$1').split(/\s+/).filter(Boolean);
    if (tokens.length === 0) return true;
    return tokens.every((t) => satisfiesComparator(version, t));
  });
}

describe('satisfiesRange（判定ロジック自体の検証）', () => {
  it.each([
    ['22.23.5', '>=22.23.4', true],
    ['22.23.2', '>=22.23.4', false], // Bug #57 の既知の悪い例: 検出できること
    ['22.23.5', '^20.19.0 || >=22.12.0', true],
    ['22.23.5', '^20.19.0 || ^22.13.0 || >=23.5.0', true],
    ['22.12.0', '^20.19.0 || ^22.13.0 || >=23.5.0', false],
    ['22.23.5', '^20.9.0', false],
    ['22.23.5', '20 || >=22', true],
    ['21.0.0', '20 || >=22', false],
    ['22.23.5', '>= 12.0.0', true],
    ['22.23.5', '*', true],
    ['22.23.5', '^10 || ^12 || ^13.7 || ^14 || >=15.0.1', true],
    ['22.23.5', '>=14.16', true],
    ['22.23.5', '<22', false],
    ['22.23.5', '>22', false], // 部分指定の ">" は次のメジャー以上（再レビュー A3）
    ['23.0.0', '>22', true],
    ['22.23.5', '<=22', true], // 部分指定の "<=" はそのメジャー全体を含む
    ['23.0.0', '<=22', false],
    ['22.23.5', '<=22.23', true],
  ])('%s は %s を満たす: %s', (v, range, expected) => {
    expect(satisfiesRange(v, range)).toBe(expected);
  });

  it.each(['1.0.0 - 30', '>=22.0.0-0'])('未対応の形式 %s は黙って通さず例外にする', (range) => {
    expect(() => satisfiesRange('22.23.5', range)).toThrow();
  });
});

/** npm の os 指定（否定 "!win32" を含む）で Linux に入るか */
export function installsOnLinux(os) {
  if (!Array.isArray(os) || os.length === 0) return true;
  if (os.includes('!linux')) return false;
  const positives = os.filter((o) => !o.startsWith('!'));
  return positives.length === 0 || positives.includes('linux');
}

describe('installsOnLinux（os フィルタの検証）', () => {
  it.each([
    [undefined, true], [['linux'], true], [['win32'], false], [['darwin', 'linux'], true],
    [['!win32'], true], [['!aix'], true], [['!linux'], false], [['win32', '!aix'], false],
  ])('os=%j は Linux に入る: %s', (os, expected) => {
    expect(installsOnLinux(os)).toBe(expected);
  });
});

describe('Node.js 宣言と依存 engines.node の整合（Bug #57）', () => {
  const nvmrc = readFileSync(join(ROOT, '.nvmrc'), 'utf8').trim();
  const pkg = readJson('package.json');
  const lock = readJson('package-lock.json');

  it('.nvmrc は完全なパッチ版（x.y.z）で固定されている', () => {
    expect(nvmrc).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('package.json と package-lock.json の engines.node は ">=.nvmrc" と一致する', () => {
    expect(pkg.engines.node).toBe(`>=${nvmrc}`);
    expect(lock.packages[''].engines.node).toBe(`>=${nvmrc}`);
  });

  it('Linux（Cloudflare Pages）で入る全パッケージの engines.node を .nvmrc の版で満たす', () => {
    const violations = Object.entries(lock.packages)
      .filter(([name]) => name !== '')
      .filter(([, meta]) => typeof meta.engines === 'object' && meta.engines && typeof meta.engines.node === 'string')
      // os 指定が Linux を含まないもの（win32 専用の optional バイナリ等）は Pages に入らない
      .filter(([, meta]) => installsOnLinux(meta.os))
      .filter(([, meta]) => !satisfiesRange(nvmrc, meta.engines.node))
      .map(([name, meta]) => `${name.replace(/^.*node_modules\//, '')}@${meta.version} requires node ${meta.engines.node}`);
    expect(violations, `.nvmrc ${nvmrc} を満たさない依存`).toEqual([]);
  });
});
