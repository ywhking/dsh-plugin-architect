import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const patch = readFileSync(join(root, 'cordis.patch.yml'), 'utf8')

test('declares the host environment row and browser half', () => {
  assert.equal(pkg.exports['.'], './lib/index.js')
  assert.equal(pkg.exports['./environment'], './lib/environment.js')
  assert.equal(pkg.exports['./skills'], './lib/skills.js')
  assert.equal(pkg.exports['./client'], './lib/client.js')
  assert.equal(pkg.dependencies['@deepseek-ai/schemastery'], '3.18.6-alpha.1')
  assert.equal(pkg.dsh.client.platform, 'web')
  assert.match(patch, /id: software-architect-environment/)
  // The root row must be the bare package name so client-modules scans it.
  assert.match(patch, /name: 'dsh-software-architect'/)
  assert.match(patch, /name: 'dsh-software-architect\/skills'/)
})

test('ships a parseable client bundle in the module-table wrapper', () => {
  const clientPath = join(root, 'lib', 'client.js')
  const source = readFileSync(clientPath, 'utf8')

  execFileSync(process.execPath, ['--check', clientPath])
  assert.match(source, /window\.__ModuleLoader__\.load\(/)
  assert.match(source, /id: 'dsh-software-architect'/)
  assert.match(source, /settings\.section/)
  assert.match(source, /software-architect-environment/)
})

test('persona sends code-facing work through the configured project context', () => {
  const personaStart = patch.indexOf('prefix: |')
  const personaEnd = patch.indexOf('- id: architect-skills')
  assert.ok(personaStart > 0 && personaEnd > personaStart, 'persona block is present')
  const persona = patch.slice(personaStart, personaEnd)

  assert.match(persona, /project-context/)
  assert.match(persona, /DSH_ARCH_/)
  assert.match(persona, /设置 → 软件架构师/)
  assert.match(persona, /不要拿当前目录顶替/)
  assert.match(persona, /不做 checkout、pull、reset/)
})
