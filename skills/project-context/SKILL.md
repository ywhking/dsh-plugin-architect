---
name: project-context
description: "Use when you need the current project's name, Git checkout, branch, or remote before reading code, reviewing an existing architecture, or grounding a design in the real system. 用于读取当前项目的名称、Git 仓库路径、分支与远端，或解释 DSH_ARCH_* 变量。"
whenToUse: 当需要读项目代码、核对现有实现、评审既有架构，或技能里的 DSH_ARCH_* 占位符需要解释时。
---

# 项目上下文

架构工作要对真实系统负责。开始读项目代码、评审既有架构或让设计对齐实现之前，先确认当前配置的项目仓库与分支；配置缺失就问用户，不要猜路径。

## 当前配置（来自「设置 → 软件架构师」）

- 项目名称：**${DSH_ARCH_PROJECT_NAME}**
- 项目简介：${DSH_ARCH_PROJECT_DESCRIPTION}
- 本地仓库：`${DSH_ARCH_PROJECT_PATH}`
- 当前分支：`${DSH_ARCH_GIT_BRANCH}`
- Git 远端：${DSH_ARCH_GIT_REMOTE}

未配置的项显示为「（未配置）」。Git 路径为空时，不要用当前会话目录顶替。

## 环境变量

这些值同时投影为架构师会话 shell 里的环境变量，只在 `architect` preset 的会话可见：

| 变量 | 含义 |
|---|---|
| `DSH_ARCH_PROJECT_NAME` | 当前项目名称 |
| `DSH_ARCH_PROJECT_DESCRIPTION` | 项目一句话简介 |
| `DSH_ARCH_PROJECT_PATH` | 本地 Git 仓库绝对路径 |
| `DSH_ARCH_GIT_BRANCH` | 当前工作分支 |
| `DSH_ARCH_GIT_REMOTE` | Git 远端地址（可选） |

## 使用方式

```bash
test -d "${DSH_ARCH_PROJECT_PATH:?未配置}"
git -C "${DSH_ARCH_PROJECT_PATH:?未配置}" rev-parse --show-toplevel
git -C "${DSH_ARCH_PROJECT_PATH:?未配置}" branch --show-current
git -C "${DSH_ARCH_PROJECT_PATH:?未配置}" status --short
```

- 路径可能含空格，始终加引号；用 `${DSH_ARCH_PROJECT_PATH:?未配置}`，值为空时命令直接失败，而不是悄悄跑在会话目录里。
- `--show-toplevel` 不等于配置路径，说明配置指向了仓库子目录：报告「期望 vs 实际」，请用户核对设置。
- 当前分支与 `DSH_ARCH_GIT_BRANCH` 不一致时报告差异，不自动 checkout。
- 读代码是只读行为；`fetch`、`pull`、`checkout`、`reset` 都会改工作区或 `.git`，除非用户明确要求，否则不做。

## 缺失与失败

- 未配置 Git 路径：列出缺项，请用户到「设置 → 软件架构师」填写；期间只做不依赖代码的通用架构讨论。
- 目录不存在或不是 Git 仓库：停下说明现状，问用户是要克隆、换路径，还是按无代码方式继续；不自行创建或覆盖目录。
- 仓库路径在会话工作区之外、读取被沙箱拒绝：如实说明被拒绝，请用户批准或把项目放到工作区内；不换目录重试。

设置改动后，技能缓存会失效，下次加载本技能即拿到新值。
