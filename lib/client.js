/**
 * dsh-software-architect browser half.
 *
 * This file is a hand-authored client bundle in the Harness module-table
 * format (`window.__ModuleLoader__.load({ id, factory })`). The package has no
 * build step, so the wrapper and the plain `React.createElement` page below are
 * the shipped artifact. `require` resolves the browser platform modules the
 * shell already provides; the factory only registers a `settings.section`
 * contribution and never imports Host code.
 *
 * The page edits the settings namespace owned by the root row
 * `software-architect-environment` (lib/environment.js). It shows up in
 * Settings → 软件架构师 only while the Host serves that namespace, so a profile
 * without the row (or a non-web surface) shows no trace of it.
 */

window.__ModuleLoader__.load({
  id: 'dsh-software-architect',
  factory: (require) => {
    var module = { exports: {} }
    var exports = module.exports
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' })

    const React = require('react')
    const {
      SettingsForm,
      SettingsFormModel,
      SettingsValueField,
      settingsTextField,
    } = require('@deepseek-ai/dsh-client-ui-primitives')

    /** Settings nav id; also the `settings.section` slot key. */
    const SECTION_ID = 'software-architect'
    /** Loader entry id of the Host row, which is the settings namespace. */
    const SETTINGS_NS = 'software-architect-environment'
    /** Nav position: after General (0), Models (10), Plugins (15), IM (20), PM (25). */
    const SECTION_ORDER = 26

    /** Text fields the page edits, in display order. */
    const TEXT_FIELDS = [
      ['projectName', '项目名称', '例如：智能客服后台'],
      ['projectDescription', '项目简介', '一句话说明项目服务谁、解决什么问题'],
      ['projectPath', 'Git 项目路径', '本地仓库的绝对路径，例如 /home/me/work/my-project'],
      ['gitBranch', '当前分支', '例如 main；留空表示未指定'],
      ['gitRemote', 'Git 远端', '可选，例如 git@github.com:team/project.git'],
    ]

    /** Copy the settings form frame renders around this page's fields. */
    const FORM_LABELS = {
      unavailable: '当前部署没有启用软件架构师工作环境配置。',
      readOnly: '设置文档为只读，无法保存。',
      saveFailed: '保存失败，请检查后重试。',
      save: '保存',
      saving: '保存中…',
    }

    /** Page intro; `${...}` is intentionally a literal example for the user. */
    const INTRO = '这里配置当前项目的名称、Git 仓库路径、分支与远端。'
      + '保存后，架构师会话的 shell 会获得 DSH_ARCH_* 环境变量，技能里的 ${DSH_ARCH_*} 占位符会使用这些值。'

    /** Props shared by every text field control. */
    function textFieldProps(state, props, key, label, hint) {
      const field = state.fields[key]
      const disabled = !state.writable || state.saving
      return {
        id: `architect-config-${key}`,
        label,
        hint,
        overriddenLabel: '已覆盖',
        resetLabel: '重置',
        invalidLabel: '格式无效',
        disabled,
        text: field.text,
        overridden: field.overridden,
        invalid: field.invalid,
        onEdit: (text) => { props.edit(key, text) },
        onReset: () => { props.resetField(key) },
      }
    }

    /** Render the page. */
    function SoftwareArchitectSection(props) {
      const state = props.useArchitectEnvironment((snapshot) => snapshot)
      const textFields = TEXT_FIELDS.map(([key, label, hint]) => React.createElement(
        SettingsValueField,
        { key, ...textFieldProps(state, props, key, label, hint) },
      ))
      return React.createElement(
        'div',
        null,
        React.createElement('p', {
          style: {
            margin: '0 0 16px',
            color: 'var(--dsw-text-secondary, #666)',
            lineHeight: 1.6,
          },
        }, INTRO),
        React.createElement(
          SettingsForm,
          {
            labels: FORM_LABELS,
            state,
            onSave: props.save,
            onDiscard: props.discard,
          },
          ...textFields,
        ),
      )
    }

    /** Required client services: the settings slot registry and shared forms. */
    const inject = ['slots', 'configForms']

    /**
     * Mount the settings section while the Host serves its namespace.
     * @param ctx - browser plugin context.
     */
    function apply(ctx) {
      const form = ctx.configForms.get(SETTINGS_NS)
      const model = new SettingsFormModel(
        form,
        TEXT_FIELDS.map(([key]) => settingsTextField(key)),
      )
      const formStore = model.bind(() => {
        const shell = model.shell()
        const fields = {}
        for (const [key] of TEXT_FIELDS) fields[key] = model.field(key)
        return { ...shell, fields }
      })

      const face = {
        hooks: {
          architectEnvironment: formStore,
        },
        edit: (field, text) => { model.actions().edit(field, text) },
        resetField: (field) => { model.actions().resetField(field) },
        save: () => { model.actions().save() },
        discard: () => { model.actions().discard() },
      }

      ctx.effect(() => () => {
        model.dispose()
      }, 'software-architect: settings form teardown')

      ctx.effect(() => ctx.configForms.whileServed([SETTINGS_NS], () => ctx.slots.inject('settings.section', () => ctx.slots.register({
        name: 'settings.section',
        id: SECTION_ID,
        order: SECTION_ORDER,
        label: '软件架构师',
        inject: () => face,
      }, SoftwareArchitectSection))), 'software-architect: settings section')
    }

    exports.apply = apply
    exports.inject = inject
    return module.exports
  },
})
