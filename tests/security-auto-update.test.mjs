/** SEC-43（Issue #179）: npm 脆弱性の自動更新。ネットワークには出ない。 */
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import yaml from 'js-yaml';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildPlan, findTooNew, inspectLockDiff, parseAudit, renderMarkdown, updateLevel } from '../scripts/security-auto-update.mjs';

const pkg = (version, extra = {}, name = 'a') => ({ version, resolved: `https://registry.npmjs.org/${name}/-/x-${version}.tgz`, integrity: `sha512-${version}`, ...extra });
const lock = (packages, root = { name: 'blog' }) => ({ lockfileVersion: 3, packages: { '': root, ...packages } });
const blockersOf = (a, b) => inspectLockDiff(lock(a), lock(b), ['a']).blockers;
const A_HIGH = { name: 'a', severity: 'high' };
const B_LOW = { name: 'b', severity: 'low' };

describe('updateLevel', () => {
  it.each([
    ['1.2.3', '1.2.4', 'patch'], ['1.2.3', '1.3.0', 'minor'], ['1.2.3', '2.0.0', 'major'],
    ['0.2.3', '0.2.4', 'patch'], ['0.2.3', '0.3.0', 'major'], ['1.2.3', '1.2.2', 'downgrade'],
    ['1.2.3', '1.3.0-beta.1', 'unknown'], [undefined, '1.0.0', 'unknown'],
  ])('%s → %s は %s', (a, b, level) => expect(updateLevel(a, b)).toBe(level));
});

describe('inspectLockDiff', () => {
  const A = { 'node_modules/a': pkg('1.0.0') };
  it('パッチ・マイナーと新しい推移的依存、削除を許す', () => {
    const r = inspectLockDiff(lock({ ...A, 'node_modules/gone': pkg('1.0.0') }), lock({ 'node_modules/a': pkg('1.1.0'), 'node_modules/@s/new': pkg('3.0.0', {}, '@s/new') }));
    expect(r.blockers).toEqual([]);
    expect(r.changes).toEqual([{ name: 'a', from: '1.0.0', to: '1.1.0' }, { name: '@s/new', from: null, to: '3.0.0' }]);
  });
  it('既存の版の巻き上げ移動は変更とみなさない', () => {
    const r = inspectLockDiff(lock({ 'node_modules/b/node_modules/a': pkg('1.0.0') }), lock(A));
    expect(r).toEqual({ blockers: [], changes: [] });
  });
  it.each([
    ['メジャー', { 'node_modules/a': pkg('2.0.0') }],
    ['ダウングレード', { 'node_modules/a': pkg('0.9.0') }],
    ['プレリリース', { 'node_modules/a': pkg('1.1.0-rc.1') }],
    ['公式以外の取得元', { 'node_modules/a': pkg('1.0.1', { resolved: 'https://evil.example/a.tgz' }) }],
    ['似た名前のホスト', { 'node_modules/a': pkg('1.0.1', { resolved: 'https://registry.npmjs.org.evil.example/a.tgz' }) }],
    ['integrity なし', { 'node_modules/a': pkg('1.0.1', { integrity: undefined }) }],
    ['link', { 'node_modules/a': pkg('1.0.1', { link: true }) }],
    ['新しい install スクリプト', { 'node_modules/a': pkg('1.0.1', { hasInstallScript: true }) }],
    ['同じ版のハッシュ差し替え', { 'node_modules/a': pkg('1.0.0', { integrity: 'sha512-evil' }) }],
    ['同じ版の取得元差し替え', { 'node_modules/a': pkg('1.0.0', { resolved: 'https://evil.example/a.tgz' }) }],
    ['新規依存のプレリリース', { ...A, 'node_modules/n': pkg('1.0.0-beta', {}, 'n') }],
    ['別パッケージの tarball', { 'node_modules/a': pkg('1.0.1', {}, 'b') }],
    ['想定外の場所', { ...A, '../x/node_modules/a': pkg('1.0.0') }],
    ['別名の追加', { 'node_modules/a': pkg('1.0.1', { name: 'b' }, 'b') }],
    ['同じ版の install スクリプト追加', { 'node_modules/a': pkg('1.0.0', { hasInstallScript: true }) }],
    ['同じ版の依存の変更', { 'node_modules/a': pkg('1.0.0', { dependencies: { evil: '*' } }) }],
  ])('%s は止める', (_label, after) => expect(blockersOf(A, after).length).toBeGreaterThan(0));
  it('メジャーは直接依存と脆弱性のあるパッケージだけ止め、連動する推移的依存は通す。版が下がるのは常に止める', () => {
    const to = (v) => lock({ 'node_modules/a': pkg(v) }, { dependencies: { d: '^1' } });
    expect(inspectLockDiff(to('1.0.0'), to('2.0.0')).blockers).toEqual([]);
    expect(inspectLockDiff(to('1.0.0-beta.1'), to('1.0.0-beta.2')).blockers).toEqual([]);
    expect(inspectLockDiff(to('1.0.0'), to('2.0.0'), ['a']).blockers).toHaveLength(1);
    expect(inspectLockDiff(to('2.0.0'), to('1.0.0')).blockers).toHaveLength(1);
    expect(inspectLockDiff(to('2.0.0'), to('1.0.0-beta.1')).blockers).toHaveLength(1);
    expect(inspectLockDiff(to('2.0.0'), to('2.1.0-beta.1')).blockers).toHaveLength(1);
    expect(inspectLockDiff(to('1.0.0'), lock({ 'node_modules/a': pkg('1.0.0', { dev: true }) }, { dependencies: { d: '^1' } })).blockers).toEqual([]);
    expect(inspectLockDiff(lock({ 'node_modules/a': pkg('1.0.0', { libc: ['glibc'] }) }), lock({ 'node_modules/a': pkg('1.0.0') })).blockers).toEqual([]);
    for (const key of ['dependencies', 'devDependencies']) {
      const direct = (v) => lock({ 'node_modules/a': pkg(v) }, { [key]: { a: '*' } });
      expect(inspectLockDiff(direct('1.0.0'), direct('2.0.0')).blockers).toHaveLength(1);
    }
  });
  it('ルートの依存宣言・lockfileVersion の変更は止める', () => {
    expect(inspectLockDiff(lock(A), lock(A, { name: 'other' })).blockers).toHaveLength(1);
    expect(inspectLockDiff(lock(A), { ...lock(A), lockfileVersion: 2 }).blockers).toHaveLength(1);
  });
});

describe('parseAudit は監査できなかった結果を0件と読まない', () => {
  const ok = { auditReportVersion: 2, vulnerabilities: { a: { severity: 'high' } }, metadata: { vulnerabilities: { total: 1 } } };
  it('正常', () => expect(parseAudit(JSON.stringify(ok))).toEqual([A_HIGH]));
  it.each([
    '', 'oops', '{}', 'null', JSON.stringify({ error: { code: 'ENOAUDIT' } }), JSON.stringify({ message: 'request failed', statusCode: 503 }),
    JSON.stringify({ ...ok, vulnerabilities: {} }), JSON.stringify({ ...ok, metadata: {} }),
  ])('%s は例外', (text) => expect(() => parseAudit(text)).toThrow());
});

describe('findTooNew', () => {
  const now = new Date('2026-12-08T06:00:00Z');
  const check = (at) => findTooNew([{ name: 'a', to: '1.0.1' }], async () => at, now);
  it('ちょうど6時間は通し、それ未満・未来・不明は待つ', async () => {
    expect(await check('2026-12-08T00:00:00Z')).toEqual([]);
    for (const at of ['2026-12-08T00:00:01Z', '2026-12-09T00:00:00Z', undefined, 'x']) expect(await check(at)).toEqual(['a@1.0.1']);
  });
});

describe('buildPlan', () => {
  const before = JSON.stringify(lock({ 'node_modules/a': pkg('1.0.0') }));
  const after = JSON.stringify(lock({ 'node_modules/a': pkg('1.0.1') }));
  const base = { pkg: '{}', lock: before };
  const run = (o = {}) => buildPlan({
    main: base, staging: base, audit: async (f) => (f.lock === before ? [A_HIGH] : []),
    fix: async () => after, publishedAt: async () => '2020-01-01T00:00:00Z', ...o,
  });
  it('脆弱性があれば update', async () => expect(await run()).toMatchObject({ status: 'update', lock: after, remaining: [], reasons: [] }));
  it('脆弱性が無ければ ok（fix を呼ばない）', async () => {
    expect((await run({ audit: async () => [], fix: () => { throw new Error('呼ばれた'); } })).status).toBe('ok');
  });
  it('staging だけ反映済みなら staging の lockfile でやり直す', async () => {
    const plan = await run({ stagingLockIsBot: true, staging: { pkg: '{}', lock: after }, fix: () => { throw new Error('呼ばれた'); } });
    expect(plan).toMatchObject({ status: 'update', lock: after });
  });
  it('staging の lockfile も差分検査を通す', async () => {
    const bad = JSON.stringify(lock({ 'node_modules/a': pkg('2.0.0') }));
    const plan = await run({ stagingLockIsBot: true, staging: { pkg: '{}', lock: bad } });
    expect(plan.status).toBe('action-required');
    expect(plan.lock).toBeUndefined();
  });
  it.each([
    ['package.json が違う', { staging: { pkg: '{"x":1}', lock: before } }],
    ['人が staging に置いた lockfile', { staging: { pkg: '{}', lock: after } }],
    ['修正版なし', { fix: async () => before }],
    ['脆弱性が減らない', { audit: async () => [A_HIGH] }],
    ['メジャー', { fix: async () => JSON.stringify(lock({ 'node_modules/a': pkg('2.0.0') })) }],
  ])('%s は action-required で lockfile を出さない', async (_l, o) => {
    const plan = await run(o);
    expect(plan.status).toBe('action-required');
    expect(plan.lock).toBeUndefined();
  });
  it('公開直後は waiting で lockfile を出さない', async () => {
    const plan = await run({ publishedAt: async () => new Date().toISOString() });
    expect(plan.status).toBe('waiting');
    expect(plan.lock).toBeUndefined();
  });
  it('一部だけ直せるなら update し、残りを伝える', async () => {
    const plan = await run({ audit: async (f) => (f.lock === before ? [A_HIGH, B_LOW] : [B_LOW]) });
    expect(plan).toMatchObject({ status: 'update', remaining: ['b（low）'] });
    expect(plan.reasons[0]).toContain('b（low）');
  });
  it('監査・レジストリの失敗は例外のまま', async () => {
    await expect(run({ audit: async () => { throw new Error('audit'); } })).rejects.toThrow('audit');
    await expect(run({ publishedAt: async () => { throw new Error('registry'); } })).rejects.toThrow('registry');
  });
  it('Issue に出す文字列はコード表記にする', () => {
    const md = renderMarkdown({ status: 'action-required', vulnerabilities: ['@user`x'], changes: [], reasons: ['a\n# b'] });
    expect(md).toContain('- `@user x`');
    expect(md).not.toMatch(/^# b/m);
  });
});

describe('反映スクリプト（ローカルの bare リポジトリ・偽の gh / curl）', () => {
  let dir; let work; let planned;
  const git = (cwd, ...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...a], { cwd, encoding: 'utf8' }).trim();
  const remoteHead = () => git(join(dir, 'remote.git'), 'rev-parse', 'refs/heads/staging');
  const release = (env = {}) => spawnSync('bash', ['scripts/security-auto-update-release.sh'], {
    cwd: work, encoding: 'utf8',
    env: {
      PATH: `${join(dir, 'bin')}:${process.env.PATH}`, HOME: dir, GIT_CONFIG_NOSYSTEM: '1', RUNNER_TEMP: dir, GITHUB_REPOSITORY: 'o/r', TARGET: 'staging', PLANNED_SHA: planned,
      LOCK_SHA256: createHash('sha256').update('new\n').digest('hex'), SITE: 'https://site.invalid', DEPLOY_TRIES: '2', DEPLOY_INTERVAL: '0',
      FAKE_CONCLUSION: 'success', FAKE_HTTP: '200', ...env,
    },
  });
  const tool = (name, body) => { writeFileSync(join(dir, 'bin', name), `#!/bin/sh\n${body}\n`); chmodSync(join(dir, 'bin', name), 0o755); };

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'sec43-'));
    work = join(dir, 'work');
    mkdirSync(join(dir, 'bin')); mkdirSync(join(dir, 'plan'));
    tool('gh', 'printf %s "$FAKE_CONCLUSION"');
    tool('curl', 'printf %s "$FAKE_HTTP"');
    tool('sha256sum', 'exec shasum -a 256 "$@"');
    git(dir, 'init', '-q', '--bare', 'remote.git');
    git(dir, 'clone', '-q', 'remote.git', 'work');
    git(work, 'checkout', '-qb', 'staging');
    mkdirSync(join(work, 'scripts'));
    cpSync('scripts/security-auto-update-release.sh', join(work, 'scripts/security-auto-update-release.sh'));
    writeFileSync(join(work, 'package-lock.json'), 'old\n');
    git(work, 'add', '.'); git(work, 'commit', '-qm', 'base'); git(work, 'push', '-q', 'origin', 'staging');
    planned = git(work, 'rev-parse', 'HEAD');
    writeFileSync(join(dir, 'plan/package-lock.json'), 'new\n');
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('package-lock.json だけを許可済みの名義で反映する', () => {
    const r = release();
    expect(r.status, r.stdout + r.stderr).toBe(0);
    const remote = join(dir, 'remote.git');
    expect(git(remote, 'diff', '--name-only', planned, 'staging')).toBe('package-lock.json');
    expect(git(remote, 'rev-parse', 'staging^')).toBe(planned);
    expect(git(remote, 'show', '-s', '--format=%an|%ae|%cn|%ce', 'staging')).toBe(Array(2).fill('github-actions[bot]|41898282+github-actions[bot]@users.noreply.github.com').join('|'));
  });
  it('検証後にブランチが進んでいたら反映しない', () => {
    writeFileSync(join(work, 'post.md'), 'x'); git(work, 'add', '.'); git(work, 'commit', '-qm', 'cms'); git(work, 'push', '-q', 'origin', 'staging');
    const head = remoteHead();
    expect(release().status).not.toBe(0);
    expect(remoteHead()).toBe(head);
  });
  it('lockfile のハッシュが計画と違えば反映しない', () => {
    writeFileSync(join(dir, 'plan/package-lock.json'), 'tampered\n');
    expect(release().status).not.toBe(0);
    expect(remoteHead()).toBe(planned);
  });
  it('対象外のブランチ名は拒否する', () => {
    expect(release({ TARGET: 'other' }).status).not.toBe(0);
  });
  it('反映済みなら新しいコミットを作らず、確認だけ行う', () => {
    expect(release({ LOCK_SHA256: createHash('sha256').update('old\n').digest('hex') }).status).not.toBe(0);
    writeFileSync(join(dir, 'plan/package-lock.json'), 'old\n');
    expect(release({ LOCK_SHA256: createHash('sha256').update('old\n').digest('hex') }).status).toBe(0);
    expect(remoteHead()).toBe(planned);
  });
  it('gh の一時的な失敗は、標準出力の応答本文を結論と読まずに待つ（agent-rules#46 と同じ型）', () => {
    tool('gh', `if [ -f "${join(dir, 'called')}" ]; then printf success; else touch "${join(dir, 'called')}"; printf '{"message":"Server Error"}'; exit 1; fi`);
    const r = release();
    expect(r.status, r.stdout + r.stderr).toBe(0);
  });
  it('push 後に失敗したジョブの再実行は、同じコミットを確かめ直すだけにする', () => {
    expect(release({ FAKE_CONCLUSION: 'failure' }).status).not.toBe(0);
    const head = remoteHead();
    expect(head).not.toBe(planned);
    const r = release();
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(remoteHead()).toBe(head);
  });
  it.each([['デプロイ失敗', { FAKE_CONCLUSION: 'failure' }], ['デプロイ時間切れ', { FAKE_CONCLUSION: '' }], ['サイト異常', { FAKE_HTTP: '500' }]])('%s は失敗にする', (_l, env) => {
    expect(release(env).status).not.toBe(0);
  });
});

describe('ワークフローの権限境界', () => {
  const wf = yaml.load(readFileSync('.github/workflows/security-auto-update.yml', 'utf8'));
  const text = readFileSync('.github/workflows/security-auto-update.yml', 'utf8');
  it('既定の権限なし。パッケージのコードを動かす verify は読み取りだけで、資格情報もキャッシュも残さない', () => {
    expect(wf.permissions).toEqual({});
    expect(wf.jobs.verify.permissions).toEqual({ contents: 'read' });
    for (const job of ['plan', 'verify']) {
      const steps = wf.jobs[job].steps;
      for (const s of steps.filter((x) => x.uses?.startsWith('actions/checkout@'))) expect(s.with['persist-credentials']).toBe(false);
      for (const s of steps.filter((x) => x.uses?.startsWith('actions/setup-node@'))) expect(s.with['package-manager-cache']).toBe(false);
    }
    expect(text).not.toMatch(/secrets\.|pull_request/);
  });
  it('書き込み権限を持つジョブは npm / npx / node を実行しない', () => {
    for (const job of Object.values(wf.jobs).filter((j) => Object.values(j.permissions).includes('write'))) {
      for (const s of job.steps) expect(s.run || '').not.toMatch(/\b(npm (ci|install|run|test|exec)|npx |node )/);
    }
    const code = readFileSync('scripts/security-auto-update-release.sh', 'utf8').split('\n').filter((l) => !/^\s*#/.test(l)).join('\n');
    expect(code).not.toMatch(/\b(npm (ci|install|run|test)|npx|node )\b/);
    expect(code).not.toMatch(/--force|push -f/);
  });
  it('本番反映は staging の反映と検証の後だけ。手動実行の既定は反映なし', () => {
    expect(wf.jobs['release-main'].needs).toEqual(expect.arrayContaining(['verify', 'release-staging']));
    expect(wf.jobs['release-main'].if).toBeUndefined();
    expect(wf.jobs['release-staging'].needs).toContain('verify');
    expect(wf.jobs['release-staging'].if).not.toMatch(/always|failure|cancelled/);
    expect(wf.on.workflow_dispatch.inputs.release.default).toBe(false);
  });
  it('本番デプロイの失敗を翌日以降も通知する', () => {
    expect(wf.jobs['production-health'].permissions).toEqual({ contents: 'read', checks: 'read' });
    expect(wf.jobs.notify.needs).toEqual(expect.arrayContaining(Object.keys(wf.jobs).filter((j) => j !== 'notify')));
  });
  it('run に ${{ }} を直接埋め込まない', () => {
    for (const job of Object.values(wf.jobs)) for (const s of job.steps) expect(s.run || '').not.toContain('${{');
  });
});
