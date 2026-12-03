import test from 'node:test'
import assert from 'node:assert/strict'

/** Minimal module-table harness: capture the factory the bundle registers. */
async function loadClientBundle() {
  let registered
  globalThis.window = {
    __ModuleLoader__: {
      load(entry) {
        registered = entry
      },
    },
  }
  await import('../lib/client.js')
  assert.equal(registered.id, 'dsh-software-architect')
  const exports = registered.factory((name) => {
    if (name === 'react') {
      return { createElement: (type, props, ...children) => ({ type, props, children }) }
    }
    if (name === '@deepseek-ai/dsh-client-ui-primitives') {
      class FakeSettingsFormModel {
        bind(project) {
          this.project = project
          return {
            getSnapshot: () => project(),
            subscribe: () => () => {},
          }
        }

        shell() {
          return { available: true, writable: true, dirty: false, invalid: false, saving: false, failed: false }
        }

        field() {
          return { text: '', overridden: false, invalid: false }
        }

        actions() {
          return { edit: () => {}, resetField: () => {}, save: () => {}, discard: () => {} }
        }

        dispose() {}
      }
      return {
        SettingsForm: () => {},
        SettingsFormModel: FakeSettingsFormModel,
        SettingsValueField: () => {},
        settingsTextField: field => ({ field }),
      }
    }
    throw new Error(`unexpected module request: ${name}`)
  })
  return exports
}

test('client bundle registers the architect settings section', async () => {
  const exports = await loadClientBundle()
  assert.deepEqual(exports.inject, ['slots', 'configForms'])
  assert.equal(typeof exports.apply, 'function')

  const registered = []
  const scope = {
    getSnapshot: () => ({
      status: 'ready',
      value: {},
      base: {},
      user: {},
      writable: true,
      revision: 0,
    }),
    subscribe: () => () => {},
    mutate: async () => true,
  }
  const ctx = {
    configForms: {
      get: () => scope,
      whileServed: (namespaces, register) => register(new Set(namespaces)),
    },
    slots: {
      inject: (_name, callback) => callback(),
      register: (options, component) => {
        registered.push({ options, component })
        return () => {}
      },
    },
    effect: (fn) => {
      const disposer = fn()
      return () => { if (typeof disposer === 'function') disposer() }
    },
  }

  exports.apply(ctx)

  assert.equal(registered.length, 1)
  const { options, component } = registered[0]
  assert.equal(options.name, 'settings.section')
  assert.equal(options.id, 'software-architect')
  assert.equal(options.label, '软件架构师')
  assert.equal(typeof component, 'function')

  // Rendering needs only the injected face; no Host module is imported.
  const face = options.inject()
  const state = face.hooks.architectEnvironment.getSnapshot()
  const tree = component({
    useArchitectEnvironment: selector => selector(state),
    edit: () => {},
    resetField: () => {},
    save: () => {},
    discard: () => {},
  })
  assert.equal(tree.type, 'div')
  assert.equal(state.fields.projectName.text, '')
  assert.equal(state.fields.projectPath.text, '')
  assert.equal(state.writable, true)
})
