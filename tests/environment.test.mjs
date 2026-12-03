import test from 'node:test'
import assert from 'node:assert/strict'

import {
  FIELDS,
  Config,
  apply,
  isArchitectExecution,
  presentEnvironment,
  readEnvironment,
} from '../lib/environment.js'

/** Build the smallest host context the environment plugin touches. */
function fakeContext(entryId = 'software-architect-environment', agentPresets = undefined) {
  const shellEnv = {}
  const services = {}
  const listeners = {}
  const effects = []
  const ctx = {
    fiber: { entry: { options: { id: entryId } } },
    logger: { warn: () => {} },
    get(name) {
      return name === 'agentPresets' ? agentPresets : undefined
    },
    shellEnv: {
      register(contributor) {
        shellEnv.contributor = contributor
        return () => {}
      },
    },
    provide(name, value) {
      services[name] = value
      return () => {}
    },
    on(event, listener) {
      listeners[event] = listener
      return () => {}
    },
    effect(fn) {
      const disposer = fn()
      effects.push(disposer)
      return () => { if (typeof disposer === 'function') disposer() }
    },
  }
  return { ctx, shellEnv, services, listeners, effects }
}

test('projects configured fields onto trimmed DSH_ARCH_* values', () => {
  const config = Config({
    projectName: '  智能客服  ',
    projectDescription: '  客服工单与知识库  ',
    projectPath: ' /home/me/work/customer-service ',
    gitBranch: ' main ',
    gitRemote: 'git@github.com:team/customer-service.git',
  })
  const values = readEnvironment(config)

  assert.equal(values.DSH_ARCH_PROJECT_NAME, '智能客服')
  assert.equal(values.DSH_ARCH_PROJECT_DESCRIPTION, '客服工单与知识库')
  assert.equal(values.DSH_ARCH_PROJECT_PATH, '/home/me/work/customer-service')
  assert.equal(values.DSH_ARCH_GIT_BRANCH, 'main')
  assert.equal(values.DSH_ARCH_GIT_REMOTE, 'git@github.com:team/customer-service.git')
})

test('registers one shell-env contributor owning every declared key', () => {
  const { ctx, shellEnv } = fakeContext()
  apply(ctx, Config({ projectName: 'Alpha', projectPath: '/home/me/work/alpha' }))

  assert.equal(shellEnv.contributor.name, 'software-architect')
  assert.deepEqual(
    Object.keys(shellEnv.contributor.variables).sort(),
    FIELDS.map(field => field.env).sort(),
  )
  const resolved = shellEnv.contributor.resolve()
  assert.equal(resolved.DSH_ARCH_PROJECT_NAME, 'Alpha')
  assert.equal(resolved.DSH_ARCH_PROJECT_PATH, '/home/me/work/alpha')
  // Unset fields stay absent rather than becoming empty strings.
  assert.equal(Object.hasOwn(resolved, 'DSH_ARCH_GIT_BRANCH'), false)
})

test('scopes shell values to architect sessions', () => {
  const registry = { presetForSession: session => session.preset }
  const { ctx, shellEnv } = fakeContext('software-architect-environment', registry)
  apply(ctx, Config({ projectName: 'Alpha', projectPath: '/home/me/work/alpha' }))

  const architect = shellEnv.contributor.resolve({ agent: { session: { preset: 'architect' } } })
  assert.equal(architect.DSH_ARCH_PROJECT_NAME, 'Alpha')
  const other = shellEnv.contributor.resolve({ agent: { session: { preset: 'standard' } } })
  assert.deepEqual(other, {})
  // A command with no calling agent cannot be attributed to the architect preset.
  assert.deepEqual(shellEnv.contributor.resolve({}), {})
})

test('isArchitectExecution keeps the historical behavior without a preset registry', () => {
  const { ctx } = fakeContext()
  assert.equal(isArchitectExecution(ctx, {}), true)

  const registry = { presetForSession: session => session.preset }
  const scoped = fakeContext('software-architect-environment', registry).ctx
  assert.equal(isArchitectExecution(scoped, { agent: { session: { preset: 'architect' } } }), true)
  assert.equal(isArchitectExecution(scoped, { agent: { session: { preset: 'tester' } } }), false)
  assert.equal(isArchitectExecution(scoped, {}), false)
})

test('provides the architectEnvironment service with live values', () => {
  const { ctx, services } = fakeContext()
  apply(ctx, Config({ projectName: 'Alpha', projectPath: '/home/me/work/alpha' }))

  const service = services.architectEnvironment
  assert.equal(service.read().values.DSH_ARCH_PROJECT_NAME, 'Alpha')
  assert.equal(service.publicValues().DSH_ARCH_PROJECT_PATH, '/home/me/work/alpha')
})

test('notifies environment listeners only for its own settings namespace', () => {
  const { ctx, services, listeners } = fakeContext()
  apply(ctx, Config({ projectName: 'Alpha' }))

  let changed = 0
  const off = services.architectEnvironment.onChange(() => { changed += 1 })
  listeners['settings/document-updated']('another-plugin')
  assert.equal(changed, 0)
  listeners['settings/document-updated']('software-architect-environment')
  assert.equal(changed, 1)
  off()
  listeners['settings/document-updated']('software-architect-environment')
  assert.equal(changed, 1)
})

test('filters empty values for the shell', () => {
  assert.deepEqual(
    presentEnvironment({ A: 'x', B: '', C: 'y' }),
    { A: 'x', C: 'y' },
  )
  const config = Config({})
  assert.deepEqual(presentEnvironment(readEnvironment(config)), {})
})
