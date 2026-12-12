const { execFileSync, spawnSync } = require('child_process')
const fs = require('fs')
const os = require('os')
const path = require('path')

const script = path.resolve(
  __dirname,
  '../../.github/scripts/verify-release.sh'
)
let fixture
let env

function git(...args) {
  return execFileSync('git', args, {
    cwd: fixture,
    env,
    encoding: 'utf8'
  }).trim()
}

function verify(tag) {
  return spawnSync('bash', [script], {
    cwd: fixture,
    env: { ...env, RELEASE_TAG: tag },
    encoding: 'utf8'
  })
}

beforeEach(() => {
  fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'release-guard-'))
  env = { ...process.env, HOME: fixture, GIT_CONFIG_NOSYSTEM: '1' }
  git('init', '-q', '--initial-branch=master')
  git('config', 'user.name', 'Release Test')
  git('config', 'user.email', 'release-test@example.invalid')
  fs.writeFileSync(path.join(fixture, 'package.json'), '{"version":"0.2.1"}')
  git('add', 'package.json')
  git('commit', '-q', '-m', 'Initial fixture')
  git('tag', '0.2.1')
  git('update-ref', 'refs/remotes/origin/master', 'HEAD')
})

afterEach(() => {
  fs.rmSync(fixture, { recursive: true, force: true })
})

test('accepts a matching stable release commit on master', () => {
  expect(verify('0.2.1').status).toBe(0)
})

test.each(['0.2.0', 'v0.2.1', '0.2.1-beta.1'])(
  'rejects a mismatched or unstable tag: %s',
  (tag) => {
    const result = verify(tag)
    expect(result.status).not.toBe(0)
    expect(result.stderr).toContain('Release tag must match')
  }
)

test('rejects a tag pointing to a different commit', () => {
  git('commit', '-q', '--allow-empty', '-m', 'Another commit')
  const result = verify('0.2.1')
  expect(result.status).not.toBe(0)
  expect(result.stderr).toContain('Release tag does not point')
})

test('rejects a tagged commit outside master history', () => {
  git('commit', '-q', '--allow-empty', '-m', 'Unpromoted commit')
  git('tag', '-f', '0.2.1')
  const result = verify('0.2.1')
  expect(result.status).not.toBe(0)
  expect(result.stderr).toContain('not in master history')
})
