import test from 'node:test'
import assert from 'node:assert/strict'

import { apply, substituteEnvPlaceholders } from '../lib/skills.js'

/** Build the host surface the skill provider touches. */
function fakeContext(service) {
  const state = { factory: undefined, controls: [], listeners: [], invalidations: 0 }
  const ctx = {
    skills: {
      registerProvider(create) {
        state.factory = create
        return () => {}
      },
    },
    get(name) {
      return name === 'architectEnvironment' ? service : undefined
    },
    inject(_deps, callback) {
      if (service === undefined) return undefined
      return callback({
        architectEnvironment: service,
        effect(fn) {
          return fn()
        },
      })
    },
  }
  return { ctx, state }
}

function fakeService() {
  const values = {
    DSH_ARCH_PROJECT_NAME: '智能客服',
    DSH_ARCH_PROJECT_DESCRIPTION: '客服工单与知识库',
    DSH_ARCH_PROJECT_PATH: '/home/me/work/customer-service',
    DSH_ARCH_GIT_BRANCH: 'main',
    DSH_ARCH_GIT_REMOTE: 'git@github.com:team/customer-service.git',
  }
  const listeners = []
  return {
    read: () => ({ values }),
    publicValues: () => values,
    onChange(listener) {
      listeners.push(listener)
      return () => {
        const index = listeners.indexOf(listener)
        if (index !== -1) listeners.splice(index, 1)
      }
    },
    notify() {
      for (const listener of [...listeners]) listener()
    },
  }
}

test('registered skill bodies resolve project placeholders from architectEnvironment', async () => {
  const service = fakeService()
  const { ctx, state } = fakeContext(service)
  apply(ctx)

  assert.equal(typeof state.factory, 'function')
  const control = { invalidate: () => { state.invalidations += 1 } }
  const provider = state.factory(control)
  const candidates = await provider.list({})
  const projectContext = candidates.find(candidate => candidate.name === 'project-context')
  assert.ok(projectContext, 'project-context skill is packaged')

  const definition = await provider.get(projectContext, {})
  assert.match(definition.content, /智能客服/)
  assert.match(definition.content, /\/home\/me\/work\/customer-service/)
  assert.match(definition.content, /main/)
  assert.doesNotMatch(definition.content, /\$\{DSH_ARCH_PROJECT_NAME\}/)

  // A settings write reaches the provider through the service signal.
  service.notify()
  assert.equal(state.invalidations, 1)
})

test('registers the provider even when the environment plugin is absent', async () => {
  const { ctx, state } = fakeContext(undefined)
  apply(ctx)
  const provider = state.factory({ invalidate: () => {} })
  const candidates = await provider.list({})
  const projectContext = candidates.find(candidate => candidate.name === 'project-context')
  const definition = await provider.get(projectContext, {})
  // Without the service the placeholder is left for the model to notice.
  assert.match(definition.content, /\$\{DSH_ARCH_PROJECT_NAME\}/)
})

test('substitutes known keys, marks empty ones, and leaves unknown placeholders alone', () => {
  assert.equal(
    substituteEnvPlaceholders('项目 ${DSH_ARCH_PROJECT_NAME} / ${UNKNOWN}', {
      DSH_ARCH_PROJECT_NAME: 'Alpha',
      DSH_ARCH_PROJECT_PATH: '',
    }),
    '项目 Alpha / ${UNKNOWN}',
  )
  assert.equal(
    substituteEnvPlaceholders('路径 ${DSH_ARCH_PROJECT_PATH}', { DSH_ARCH_PROJECT_PATH: '' }),
    '路径 （未配置）',
  )
  // Shell-style references are not placeholders; the model uses them in commands.
  assert.equal(
    substituteEnvPlaceholders('echo $DSH_ARCH_PROJECT_PATH', { DSH_ARCH_PROJECT_PATH: 'x' }),
    'echo $DSH_ARCH_PROJECT_PATH',
  )
})
