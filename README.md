# dsh-software-architect

给 DeepSeek Harness 的「软件架构师」插件。安装后，新建的 agent 以软件架构师身份工作，并自带一套软件架构技能。

这是一个 **bundle**（插件包）：`dsh plugin add` 安装后，它向 profile 注入一层 cordis patch，加上一个 host 侧的项目工作环境配置插件、一个 preset 内的技能 provider，以及一个 Web 设置页。没有构建步骤，ESM JavaScript + YAML + Markdown；唯一的运行时依赖是 `@deepseek-ai/schemastery`（配置表单的 schema 定义）。

## 安装后的效果

- **身份**：新增 `architect` agent preset，persona 为资深软件架构师；新会话默认使用它。
- **技能**：该 preset 内挂载 10 个软件架构技能，只在架构师会话的目录里出现，不污染 `standard` 等编码 preset。
- **项目工作区配置**：设置页新增「软件架构师」一栏，维护当前项目的名称、Git 路径、分支与远端；保存后写入 profile 配置。
- **环境变量**：配置投影为 `DSH_ARCH_*` 环境变量，只注入架构师会话的 shell；技能正文里的 `${DSH_ARCH_*}` 占位符在加载时替换为实际值。
- **范围**：只影响安装后新建的会话；已有会话的 preset 不变。Web UI 里显式保存过默认 preset 的用户仍用自己的选择。

DSH 没有独立的「使命」字段；agent 的身份由 preset 里的 persona 决定，所以本插件通过 persona 设置使命。

## 环境要求

- DeepSeek Harness `>=0.2.2-alpha.2 <0.3.0`
- 一个支持 agent preset 的 profile（当前为 `web`）

## 安装

从本地 checkout 安装（`link:`，改动即时可见）。先安装插件的运行时依赖：

```sh
cd /home/ywhking/develop/architect-plugin
npm install --ignore-scripts
```

再安装 bundle：

```sh
dsh plugin --profile web add /home/ywhking/develop/architect-plugin
```

`dsh` 不在 PATH 时，用 checkout 里的 CLI：

```sh
node /home/ywhking/develop/deepseek-harness/apps/cli/lib/bin.js \
  plugin --profile web add /home/ywhking/develop/architect-plugin
```

安装只修改 profile 的清单；**重启正在运行的 `dsh web`** 后生效。重启后可在 Web 的 preset 切换器里看到「软件架构师」，新会话默认选中它。

验证组合层级：

```sh
dsh --profile web --dump-config | grep -E "software-architect|preset-architect|default: architect"
```

卸载：

```sh
dsh plugin --profile web remove dsh-software-architect
```

## 项目工作区配置

打开 Web 的 **设置 → 软件架构师**，填写当前项目的仓库信息并保存。配置是 profile 级的，所有架构师会话共用一份「当前项目」；换项目时直接改这里。

| 页面字段 | 配置键 | 环境变量 | 说明 |
|---|---|---|---|
| 项目名称 | `projectName` | `DSH_ARCH_PROJECT_NAME` | 当前项目/产品名 |
| 项目简介 | `projectDescription` | `DSH_ARCH_PROJECT_DESCRIPTION` | 一句话说明服务谁、解决什么问题 |
| Git 项目路径 | `projectPath` | `DSH_ARCH_PROJECT_PATH` | 本地仓库绝对路径 |
| 当前分支 | `gitBranch` | `DSH_ARCH_GIT_BRANCH` | 当前工作分支，可选 |
| Git 远端 | `gitRemote` | `DSH_ARCH_GIT_REMOTE` | 可选 |

### 环境变量

- **只有 `architect` preset 的会话**会注入非空的 `DSH_ARCH_*`；`standard`、编码等其他 preset 的 shell 看不到这些变量。判断依据是会话创建时记录的 preset。
- 未填写的项不出现（不会变成空字符串）。
- 这些变量由 `ctx.shellEnv` 管理，刻意不使用进程全局 `process.env`，所以不会影响其他 profile 或会话。

### 技能占位符

技能正文支持 `${DSH_ARCH_*}` 形式：

```markdown
项目：${DSH_ARCH_PROJECT_NAME}
仓库：`${DSH_ARCH_PROJECT_PATH}`（分支 `${DSH_ARCH_GIT_BRANCH}`）
```

- 加载技能时由宿主替换成当前值；未配置的已知变量显示「（未配置）」，未知的 `${...}` 原样保留。
- `$DSH_ARCH_*`（不带花括号）不会被替换，留给 agent 在 shell 命令里使用。
- 修改设置后会失效技能缓存，下一次加载技能即拿到新值。
- `project-context` 技能汇总了全部变量、读取命令和缺失时的处理规则；persona 要求涉及项目代码的架构工作先加载它。

## 技能清单

| 技能 | 用途 |
|---|---|
| `system-design` | 系统设计流程、边界划分、架构风格选择与代价、设计文档模板、反模式 |
| `quality-attributes` | 质量属性场景六要素、容量估算、可靠性/降级、安全威胁建模、可观测性 |
| `adr-writing` | ADR 模板与写作规则：背景、候选、决策、后果、失效条件、状态流转 |
| `c4-modeling` | C4 四层视图、每层画什么、命名图例、Mermaid 示例、一致性检查 |
| `api-design` | REST/RPC/GraphQL/事件选型、契约清单、错误模型、幂等、版本兼容 |
| `data-modeling` | 领域建模、聚合边界、存储选型、schema 检查、一致性、expand–contract 迁移 |
| `tech-selection` | 硬门槛、加权评估矩阵、PoC 设计、决策与退出策略、反模式 |
| `architecture-review` | 评审前置、十个维度、场景化提问、风险登记、通过/有条件通过/打回结论 |
| `migration-planning` | 演进原则、strangler-fig 等策略、阶段计划、数据迁移、灰度与回滚 |
| `project-context` | 当前项目的名称、Git 仓库路径、分支、远端与 `DSH_ARCH_*` 环境变量说明 |

技能描述同时包含英文触发词和中文说明，便于中英文请求命中。

## 目录结构

```
.
├── cordis.patch.yml          # bundle 注入的配置层（环境配置、preset、默认切换）
├── lib/index.js              # 根层入口：转出 environment 插件（必须是裸包名行）
├── lib/environment.js        # 工作区 Config + DSH_ARCH_* shell 变量 + architectEnvironment 服务
├── lib/skills.js             # 技能 provider：发现 skills/、按需加载、替换环境占位符
├── lib/client.js             # 设置页客户端 bundle（module-table 格式，无构建步骤）
├── skills/<name>/SKILL.md    # 技能内容，扁平命名空间
├── scripts/verify-skills.mjs # 结构校验（frontmatter、命名、大小）
├── tests/                    # provider、环境插件、设置页 bundle 的 node:test 测试与 fixture
└── package.json              # dsh.bundle + dsh.client 清单
```

## 自定义

- **改身份**：编辑 `cordis.patch.yml` 里 `preset-architect` 的 `persona.prefix`。也可以在 profile 的 `cordis.patch.yml` 里按 row id 覆盖，不动插件包。
- **加技能**：新建 `skills/<kebab-name>/SKILL.md`，frontmatter 至少包含 `name`（与目录同名、kebab-case）和以 `Use when` 开头的 `description`；运行 `npm run verify` 检查。正文需要项目信息时写 `${DSH_ARCH_*}`。
- **加工作区字段**：在 `lib/environment.js` 的 `FIELD_SPECS` 增加一项（同时给出 `key`、`env`、说明），再在 `lib/client.js` 的 `TEXT_FIELDS` 增加对应输入框；字段默认是 volatile。环境变量名必须以 `DSH_` 开头。
- **改默认 preset**：在 profile 的 `cordis.patch.yml` 里覆盖 `agent-preset-registry` 的 `default`。
- **只想要技能、不要架构师身份**：把 preset 里的 `architect-skills` 行移到 profile 根层（host 层），技能就会对所有 preset 可见。工作区配置行 `software-architect-environment` 仍在根层，独立生效。

## 开发

```sh
npm test        # provider、环境插件、设置页 bundle 单测（node:test）
npm run verify  # 校验 10 个技能的 frontmatter、命名与大小
```

技能正文控制在 8192 字符以内，避免被 standard preset 的 tool-result pruner 截断。改了 `lib/client.js` 或 `lib/environment.js` 后需要重启 `dsh web` 才会生效。

## 兼容性与设计说明

- `preset-architect` 的工具清单镜像 DSH `0.2.2-alpha.2` 的 `standard` preset。preset 是完整组合、不能继承，所以升级 DSH 后需要同步这份清单（对比 `packages/bundle/web-app/presets/standard.patch.yml`）。
- 技能 provider 挂载在 preset 内部，利用 skill registry 的 scope 分层，把技能限定在架构师会话；`standard` 等 preset 不会看到它们。
- 根层工作环境行必须使用**裸包名** `dsh-software-architect`：Web 的 client-modules 扫描器只识别裸包名或文件路径的行，`dsh-software-architect/environment` 这类子路径行不会进入浏览器模块图。技能 provider 因此改用 `dsh-software-architect/skills` 子路径；浏览器 bundle 仍由裸包名行提供。
- `@deepseek-ai/schemastery` 固定为 `3.18.6-alpha.1`，与 DSH `0.2.2-alpha.2` 的 vendored 版本一致：Host 用它序列化 schema，浏览器用 DSH 自带的那份反序列化，版本漂移可能导致设置页读不出表单。升级 DSH 时同步这个 pin。
- `lib/client.js` 是手写的 module-table bundle（`window.__ModuleLoader__.load`），不经过构建；它只 `require('react')` 和 `@deepseek-ai/dsh-client-ui-primitives` 两个浏览器平台模块，因此升级 UI 基元时要回归设置页。
- 环境变量走 `ctx.shellEnv`，每轮 shell 调用重新收集，并按会话 preset 过滤（只有 `architect` 会话可见）；配置修改不需要重启即可影响下一条命令。技能正文有缓存，靠 `settings/document-updated` 事件失效。
- 纯 JS + 数据文件，不需要 `prepare`/构建，因此从 git 或本地路径安装都不需要 pnpm 的 build 许可；但本地 link 安装要先 `npm install` 装 `schemastery`。
