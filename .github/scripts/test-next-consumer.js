const assert = require('assert')
const { spawn, execFileSync } = require('child_process')
const fs = require('fs')
const net = require('net')
const os = require('os')
const path = require('path')
const { chromium } = require('@playwright/test')
const { JSDOM } = require('jsdom')

const root = path.resolve(__dirname, '../..')
const archive = path.resolve(process.argv[2] || '')
const fixture = path.join(root, 'examples/next-app')
const reactVersion =
  process.argv[3] ||
  require(path.join(fixture, 'package.json')).dependencies.react

if (!process.argv[2] || !fs.existsSync(archive)) {
  throw new Error('Pass the packed package archive as the first argument')
}

const consumer = fs.mkdtempSync(path.join(os.tmpdir(), 'full-page-next-'))
const env = { ...process.env, NEXT_TELEMETRY_DISABLED: '1' }

async function availablePort() {
  const server = net.createServer()
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const address = server.address()
  if (!address || typeof address === 'string') {
    throw new Error('Could not allocate a Next.js port')
  }
  await new Promise((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve()))
  )
  return address.port
}

async function waitForServer(url, server) {
  const deadline = Date.now() + 30000
  while (Date.now() < deadline) {
    if (server.exitCode !== null) {
      throw new Error(`Next.js exited with status ${server.exitCode}`)
    }
    try {
      const response = await fetch(url)
      if (!response.ok) throw new Error(`Next.js returned ${response.status}`)
      return response
    } catch (error) {
      if (error.cause?.code !== 'ECONNREFUSED') throw error
      await new Promise((resolve) => setTimeout(resolve, 200))
    }
  }
  throw new Error('Next.js did not become ready in 30 seconds')
}

async function main() {
  let server
  let browser
  try {
    fs.cpSync(path.join(fixture, 'app'), path.join(consumer, 'app'), {
      recursive: true
    })
    for (const file of [
      'package.json',
      'package-lock.json',
      'next.config.mjs'
    ]) {
      fs.copyFileSync(path.join(fixture, file), path.join(consumer, file))
    }
    execFileSync('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], {
      cwd: consumer,
      env,
      stdio: 'inherit'
    })
    execFileSync(
      'npm',
      [
        'install',
        '--no-save',
        '--package-lock=false',
        '--ignore-scripts',
        '--no-audit',
        '--no-fund',
        archive,
        `react@${reactVersion}`,
        `react-dom@${reactVersion}`
      ],
      { cwd: consumer, env, stdio: 'inherit' }
    )
    for (const name of ['react', 'react-dom']) {
      const installed = require(
        path.join(consumer, `node_modules/${name}/package.json`)
      )
      assert.strictEqual(installed.version, reactVersion)
    }
    execFileSync('npm', ['run', 'build'], {
      cwd: consumer,
      env,
      stdio: 'inherit'
    })

    const port = await availablePort()
    const url = `http://127.0.0.1:${port}/`
    server = spawn(
      process.execPath,
      [
        path.join(consumer, 'node_modules/next/dist/bin/next'),
        'start',
        '--hostname',
        '127.0.0.1',
        '--port',
        String(port)
      ],
      { cwd: consumer, env, stdio: 'inherit' }
    )
    const response = await waitForServer(url, server)
    const html = await response.text()
    const document = new JSDOM(html).window.document
    assert.deepStrictEqual(
      Array.from(document.querySelectorAll('section > h1'), (element) =>
        element.textContent.trim()
      ),
      ['Server-rendered welcome', 'Server-rendered about']
    )
    assert.strictEqual(
      document.querySelector('section button').textContent,
      'Count: 0'
    )

    browser = await chromium.launch(
      process.env.E2E_BROWSER_CHANNEL
        ? { channel: process.env.E2E_BROWSER_CHANNEL }
        : {}
    )
    const page = await browser.newPage({
      viewport: { width: 1280, height: 720 }
    })
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    await page.goto(url, { waitUntil: 'networkidle' })
    await page.getByRole('button', { name: 'Count: 0' }).click()
    await page.getByRole('button', { name: 'Count: 1' }).waitFor()
    const about = page.getByRole('button', { name: 'About', exact: true })
    await about.click()
    await page.waitForFunction(() => window.scrollY === window.innerHeight)
    assert.strictEqual(await about.getAttribute('aria-current'), 'page')
    assert.deepStrictEqual(errors, [])
    console.log(`Verified Next.js App Router with React ${reactVersion}`)
  } finally {
    if (browser) await browser.close()
    if (server && server.exitCode === null && server.signalCode === null) {
      const exited = new Promise((resolve) => server.once('exit', resolve))
      server.kill('SIGTERM')
      await exited
    }
    fs.rmSync(consumer, { recursive: true, force: true })
  }
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
