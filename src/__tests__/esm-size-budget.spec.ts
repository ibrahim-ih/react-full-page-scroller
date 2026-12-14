import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

describe('packed ESM size budget', () => {
  const script = path.resolve('.github/scripts/check-esm-size.sh')
  let directory: string

  beforeEach(() => {
    directory = mkdtempSync(path.join(tmpdir(), 'esm-size-budget-'))
    mkdirSync(path.join(directory, 'package', 'dist'), { recursive: true })
    writeFileSync(
      path.join(directory, 'package', 'package.json'),
      JSON.stringify({ module: 'dist/index.modern.mjs' })
    )
  })

  afterEach(() => {
    rmSync(directory, { recursive: true, force: true })
  })

  const createArchive = (content?: Buffer) => {
    if (content) {
      writeFileSync(
        path.join(directory, 'package', 'dist', 'index.modern.mjs'),
        content
      )
    }
    const archive = path.join(directory, 'package.tgz')
    execFileSync('tar', ['-czf', archive, '-C', directory, 'package'])
    return archive
  }

  it.each([
    [6889, 6912, 0],
    [6890, 6913, 1]
  ])(
    'checks the exact %i-byte fixture boundary',
    (length, expected, status) => {
      const content = Buffer.concat(
        Array.from({ length: Math.ceil(length / 32) }, (_, index) =>
          createHash('sha256').update(String(index)).digest()
        )
      ).subarray(0, length)
      const compressed = execFileSync('gzip', ['-n', '-9'], { input: content })
      expect(compressed.length).toBe(expected)

      const result = spawnSync('bash', [script, createArchive(content)], {
        encoding: 'utf8'
      })
      expect(result.status).toBe(status)
      expect(result.stdout).toContain(`${expected} bytes gzip`)
    }
  )

  it('fails when the packed ESM entry is missing', () => {
    const result = spawnSync('bash', [script, createArchive()], {
      encoding: 'utf8'
    })
    expect(result.status).not.toBe(0)
    expect(result.stderr).toContain('index.modern.mjs')
  })

  it('fails when no package archive is provided', () => {
    const result = spawnSync('bash', [script], { encoding: 'utf8' })
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('existing npm package archive')
  })

  it('fails if the archive points to a different ESM entry', () => {
    writeFileSync(
      path.join(directory, 'package', 'package.json'),
      JSON.stringify({ module: 'dist/other.js' })
    )
    const result = spawnSync(
      'bash',
      [script, createArchive(Buffer.from('x'))],
      {
        encoding: 'utf8'
      }
    )
    expect(result.status).not.toBe(0)
    expect(result.stderr).toContain('Update the ESM size check')
  })
})
