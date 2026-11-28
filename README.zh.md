# 面向 DeepSeek Harness 的 OpenCode AI

[English](README.md) · [Русский](README.ru.md) · [简体中文](README.zh.md)

![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg) ![DSH >= 0.2.2-rc.1](https://img.shields.io/badge/DSH-%3E%3D%200.2.2--rc.1-555555) ![Node >= 22.19](https://img.shields.io/badge/Node-%3E%3D%2022.19-555555)

OpenCode AI 是 DeepSeek Harness 的模型提供商插件。它注册 LLM 路由 `dsh-opencode-ai`（显示为 **DSH OpenCode AI**），拉取网关的聊天模型列表，并按每个模型声明的协议发送 DSH 请求：OpenAI Chat Completions、OpenAI Responses、Anthropic Messages 或 Google。请求默认发往 OpenCode Go 订阅网关，也可发往 `baseURL` 指向的兼容网关。插件不依赖 `dsh-opencode-go`：运行时不使用该包，路由 id、Typert 包与 Typert 服务、设置行（`opencode-ai`）和缓存目录都是自己的，因此两个包可以同时安装。面板是右侧边栏中名为 **OpenCode** 的标签页，紧邻会话；同样的分区也出现在左侧边栏面板列表的 **OpenCode** 页面上，会话输入框旁还可选择显示额度胶囊。插件既不启动 OpenCode CLI，也不做它的封装，不添加 agent 工具，不添加斜杠命令，不自行选择默认模型，也不对外提供 OpenAI 或 Anthropic 兼容 API：协议转换只发生在发往网关的一侧。

## 新增内容

| 项目 | 作用 |
|---|---|
| 提供商路由 `dsh-opencode-ai` | 在至少配置了一个可用 Key 时向 LLM 注册表注册 **DSH OpenCode AI**，没有可用 Key 时撤回。模型来自 `baseURL/models`。 |
| 提供商路由 `dsh-opencode-free` | **DSH OpenCode Free**，需通过 `freeEnabled` 显式开启。未开启时不注册该路由、不请求 `freeBaseURL/models`，也不在任何位置提供 Free 模型。 |
| 模型发现 | 针对任一网关注册 `llm-opencode-ai` 发现；模型目录按 `refreshMinutes` 缓存在 `$DSH_HOME/cache/dsh-opencode-ai/` 下。 |
| Host 服务 | `opencodeAiModels`、`opencodeAiUsage`、`opencodeAiAccounts`、`opencodeAiAnalytics`，即浏览器端调用的 Typert remote 服务。 |
| Typert 包 | `dsh-opencode-ai`，远端 id 为 `dsh-opencode-ai#opencodeAiModels/read`、`#opencodeAiUsage/read`、`#opencodeAiUsage/readAccount`、`#opencodeAiAccounts/execute`、`#opencodeAiAnalytics/read`、`#opencodeAiAnalytics/exportCsv`。 |
| 设置分区 | `settings.section` 条目 `opencode-ai`，标题 **OpenCode Go**（顺序 20）。分区：**概览**（总开关、免费通道、账号）、**模型**、**外观**、**高级设置**。 |
| 右侧边栏标签页 | 标签类型 `opencode-ai`，标题 **OpenCode**，注册在 `sidebar.right.pane.tab` 与 `sidebar.right.pane.tab.title`（侧边栏引导顺序 30），含 **额度**、**模型**、**历史**、**设置**。 |
| 左侧边栏页面 | `main` 面板 `opencode-ai`，加上 `sidebar.panellist` 条目 **OpenCode**（顺序 30），以整页形式打开同样的分区。 |
| 会话输入框额度胶囊 | `conversation.input.right` 条目 `opencode-ai-usage`（顺序 1000）：当前账号额度与账号切换。默认隐藏，因为 `usageDisplay` 默认为 `off`。 |

两个上游名称是有意保留的：回放元数据中的线上提供商 id `opencode-go`，以及自动生成的凭据引用前缀 `DSH_OPENCODE_GO_ACCOUNT_`——已保存的 Key 按这些名字寻址。一次性迁移也会读取旧的 `opencode-go` 设置行。浏览器端只有英文与简体中文文案，没有俄语词典。

## 安装

需要 DSH 0.2.2-rc.1 或更新版本，Node.js 22.19 或更新版本。

**在 DSH 中。** 打开 **插件 → 添加插件**（Plugins → Add plugin），安装标识为 `github:maxisoft-git/dsh-opencode-ai`。插件管理器会把插件安装到整个 profile；新会话会自动加载。Web 与 Headless 是不同的 profile，需要用到该提供商的 profile 各自安装一次。本包随仓库提供已构建的 `lib/`——Host 包、浏览器 factory 与类型声明——因此从 GitHub 安装不需要构建步骤。

**从代码检出安装。** `git clone https://github.com/maxisoft-git/dsh-opencode-ai.git`，然后用 **插件 → 添加插件** 安装这个绝对目录。开发构建（`npm ci`、`npm run compile`）见 [`docs/development.md`](docs/development.md)。

## 使用

1. 打开 **设置 → OpenCode Go**。**概览** 中的 **启用 OpenCode Go** 开关默认为开启；在 **账号** 卡片点击 **添加账号**，填写名称与 OpenCode Go 订阅 API Key 并确认。Key 写入 DSH 凭据服务，页面不再显示它。最多保留 20 个账号：第一个是当前账号，列表顺序就是自动回退的尝试顺序。
2. 在会话的模型选择器中选择 **DSH OpenCode AI** 下的模型。Agent 预设与手写配置使用 `provider: dsh-opencode-ai`。
3. **模型** 分区列出已发现的模型，可为每个模型设置显示开关，并为所选模型覆盖 **上下文窗口**、**最大输出** 与思考预算。
4. 要提供平台免费模型，在 **概览** 中打开 **启用免费通道** 并保存。`dsh-opencode-free` 路由会在下一次设置更新时注册，其模型随后以 **DSH OpenCode Free** 出现在选择器中。

面板是右侧边栏的 **OpenCode** 标签页：**额度**（5 小时、每周、每月三个窗口及重置时间）、**模型**、**历史**（官方每日用量看板）与 **设置**。左侧边栏的 **OpenCode** 条目以整页形式打开同样的分区。会话输入框旁的额度胶囊默认关闭；可在 **设置 → OpenCode Go → 外观 → 额度显示** 选择 **自动**（仅在选中 **DSH OpenCode AI** 模型时显示）或 **常驻**，同一分区还可设置 **界面主题** 与 **输入栏额度样式**（`badge` 徽章或 `plain` 精简）。侧边栏额度卡片由 `showSidebarQuota`（默认关闭）启用，该项在 profile 补丁中设置，设置页面没有对应控件。

profile 补丁按插件行的 id `opencode-ai` 配置：

```yaml
- id: opencode-ai
  config:
    apiKeyEnv: OPENCODE_API_KEY
    accounts:
      - id: primary
        name: Primary
        apiKeyEnv: OPENCODE_API_KEY
      - id: backup
        name: Backup
        apiKeyEnv: OPENCODE_GO_BACKUP_KEY
    autoSwitch: true
    modelVisibility:
      deepseek-v4-pro: false
    modelLimits:
      deepseek-v4.1-flash:
        maxTokens: 8192
```

[`examples/headless.patch.yml`](examples/headless.patch.yml) 为 headless 会话选择提供商与模型。[`docs/advanced.md`](docs/advanced.md) 说明 headless、代理、手动网关配置以及免费通道的错误码。

## 配置

| 键 | 默认值 | 含义 | 存放位置 |
|---|---|---|---|
| `enabled` | `true` | 两条路由的总开关；`false` 时撤回两条路由，但设置页面仍然保留 | 插件行 `opencode-ai` |
| `freeEnabled` | `false` | 注册 `dsh-opencode-free` 路由并拉取其目录；关闭时完全不请求 `freeBaseURL` | 插件行 `opencode-ai` |
| `accounts` | `null` | 最多 20 个账号：`id`、`name` 与账号的凭据引用；第一项为当前账号 | 插件行 `opencode-ai`（仅名称与引用） |
| `apiKeyEnv` | `OPENCODE_API_KEY` | 当前账号的凭据引用 | 插件行 `opencode-ai` |
| `autoSwitch` | `false` | 遇到 401/403/429 或额度耗尽时，在输出任何内容之前尝试后续账号 | 插件行 `opencode-ai` |
| `baseURL` | `https://opencode.ai/inference/go/v1` | Go 网关：`/models` 发现、`/usage` 额度与推理 | 插件行 `opencode-ai` |
| `freeBaseURL` | `https://opencode.ai/inference/v1` | 免费网关的发现基地址 | 插件行 `opencode-ai` |
| `proxyURL` | 空 | `http:`、`https:` 或 `socks5:` 代理，可带凭据，不含路径与查询 | 插件行 `opencode-ai` |
| `usageDisplay` | `off` | 会话输入框额度胶囊：`auto`、`always` 或 `off` | 插件行 `opencode-ai` |
| `usagePillStyle` | `badge` | 胶囊外观：`badge` 或 `plain` | 插件行 `opencode-ai` |
| `showSidebarQuota` | `false` | 右侧边栏的额度卡片，独立于输入框胶囊；仅在 profile 补丁中设置，设置页面无控件 | 插件行 `opencode-ai` |
| `appearanceTheme` | `native` | `native` 通过 Host token 跟随 DSH 与第三方主题；`classic` 保留插件自己的配色与字体 | 插件行 `opencode-ai` |
| `modelVisibility` | `{}` | 按模型 id 的显示开关；Free 模型使用 `dsh-opencode-free/<id>` | 插件行 `opencode-ai` |
| `modelLimits` | `{}` | 每个模型的 `contextWindow`、`maxTokens` 与额外 `thinkingBudgets`；`null` 表示沿用目录值 | 插件行 `opencode-ai` |
| `refreshMinutes` | `60` | 模型目录缓存时长；显式刷新会立即重新核对 | 插件行 `opencode-ai` |
| `streamIdleTimeoutMs` | `300000` | 两次流事件之间的最长静默间隔，超出则请求失败 | 插件行 `opencode-ai` |
| `requestPreparationTimeoutMs` | `60000` | 路由发现与单次尝试的凭据、图片准备期限 | 插件行 `opencode-ai` |
| `requestTimeoutMs` | `1800000` | 整个派发期限，包含回退与流式输出 | 插件行 `opencode-ai` |
| `maxImages` | 未设置 | 单个请求保留的图片数；超过上限时最旧的图片被替换为文字占位 | 插件行 `opencode-ai` |
| `maxRequestImageBytes` | `20971520` | 单个请求 base64 图片载荷预算 | 插件行 `opencode-ai` |
| `requestImagePixelBudget` | `4194304` | 单张请求图片的像素预算 | 插件行 `opencode-ai` |
| `requestImageMaxBytes` | `1048576` | 单张请求图片的编码字节目标 | 插件行 `opencode-ai` |

`apiKeyEnv` 与每个 `accounts[].apiKeyEnv` 都是凭据引用：形如环境变量名的名字，由 DSH 凭据服务解析，缺失时回退到启动环境。profile 只保存名字，不保存 Key；设置页面通过同一服务写入账号，且从不回显已保存的 Key。行 id `opencode-ai` 是 `cordis.patch.yml` 中的 Loader 条目；插件的设置保存在 profile 的该行中。

## 数据与网络

**推理。** 提示文本、工具结果与附带的图片发往你配置的网关：Go 路由用 `baseURL`（默认 `https://opencode.ai/inference/go/v1`），免费路由仅在 `freeEnabled` 打开时用 `freeBaseURL`（默认 `https://opencode.ai/inference/v1`）。在官方网关上，插件使用每个模型声明的协议对应的端点：

| 声明的协议 | 请求路径 |
|---|---|
| OpenAI Chat Completions | `https://opencode.ai/inference/go/openai/v1/chat/completions` |
| OpenAI Responses | `https://opencode.ai/inference/go/openai/v1/responses` |
| Anthropic Messages | `https://opencode.ai/inference/go/anthropic/v1/messages` |
| Google | `https://opencode.ai/inference/go/google/v1beta/models/{model}:streamGenerateContent` |

自定义 `baseURL` 保留自己的前缀，由各协议的 SDK 追加资源路径；在官方地址上，如果模型列表声明了端点地址，则改用该地址。每个请求都带 `x-opencode-session` 头，由 DSH 会话 id 派生——可打印 ASCII 的 id 原样传递，其余做 sha256 + base64url——用于命中网关缓存。两种形式都不含消息正文。

**元数据、额度、历史。** `GET {baseURL}/models` 列出 Go 模型，`GET {freeBaseURL}/models` 只在 `freeEnabled` 打开时请求。`GET {baseURL}/usage` 读取单个账号 5 小时、每周与每月额度。**历史** 分区通过 Host 用所选账号的 Key 请求 `https://opencode.ai/console/api/v2/usage/export?range=7d|30d|90d`，且只支持官方网关；浏览器只收到聚合数字与 provider/model/day 行，收不到 CSV。发现请求不带 Key，额度请求携带账号 Key；两者都不含会话正文。

**Key。** 保存在 DSH 凭据服务中，名字由 profile 指定（默认 `OPENCODE_API_KEY`，面板中创建的账号为 `DSH_OPENCODE_GO_ACCOUNT_<ID>`），或从启动环境解析。浏览器永远拿不到 Key，设置页面从不回显，HTTP 错误与日志会脱敏凭据内容。

**磁盘。** `$DSH_HOME/cache/dsh-opencode-ai/go.models.json` 与 `free.models.json` 保存模型目录：模型元数据、协议声明、价格、来源 URL 与 ETag；`DSH_HOME` 默认为 `~/.dsh`。不写入提示、图片或 Key。

**日志。** 路由注册与撤回、目录刷新失败、被跳过的模型声明、被丢弃的单模型设置、不复用已保存 Key 的免费端点 origin，以及账号或迁移失败。提示、图片与 Key 值不会写入日志，插件也不产生请求跟踪或诊断文件。

**关闭方式。** `enabled: false` 撤回两条路由，`freeEnabled: false` 完全不访问免费网关。模型列表仍可从缓存读取，但推理与额度需要各自的网关；没有离线模式。

## 安全

[`SECURITY.md`](SECURITY.md) — 如何报告漏洞、支持哪些版本以及范围。
[`SECURITY-AUDIT.md`](SECURITY-AUDIT.md) — 本插件审计：数据流、访问的主机、使用的 DSH 服务、发现的问题与修复。

模型提供商处在每个会话的必经路径上：你发送的提示、工具结果与图片都会传给你配置的网关，因此这个网关必须和模型本身一样可信。自定义 `baseURL`、`proxyURL` 或中间 TLS 代理会把这份信任转移到别的主机。免费通道默认关闭，因为它把请求发往平台公开入口，并以 OpenCode CLI 的 user agent（`opencode/latest/2.2.5/cli`）标识自己；这可能违反上游条款，也可能触发限流或账号限制。

## 要求

- DeepSeek Harness 0.2.2-rc.1 或更新版本，与 `engines.dsh` 一致。Host peer 由 DSH 提供：Cordis `^4.0.5`、`@deepseek-ai/dsh-*` 各包与 `@deepseek-ai/schemastery`。
- Node.js 22.19.0 或更新版本，与 `engines.node` 一致。
- Go 路由不需要 OpenCode CLI，也不需要额外二进制。免费路由使用官方 `@oven/bun-*` 运行时包，版本锁定为 `1.4.4`，覆盖 macOS、Linux（glibc、musl、Android）、FreeBSD 与 Windows 的 x64 与 arm64。它们是可选依赖：没有匹配包时 Go 照常工作，Free 报告 `MISSING_BUN_RUNTIME`。
- 浏览器端声明为 `web` 平台；headless profile 只使用 Host 端。
- 可选：在运行 DSH 的机器上使用 HTTP、HTTPS 或 SOCKS5 代理。
- 已记录的验收结果，包括 0.2.2-rc.1 Web/client 界面仍待完成的检查，见 [`docs/verification.md`](docs/verification.md)。

## 开发

- `npm ci` 安装锁定的依赖；`npm run compile` 重新构建 `lib/`——Host 包、浏览器 factory 与类型声明。
- `npm test` 运行 `tests/` 中的 Vitest 套件（26 个 spec 文件）；`npm run typecheck` 检查 Host 与浏览器两个 TypeScript 工程。
- `npm run check:dist` 用独立重建比对每个随包产物，`npm run check:pack` 检查 npm 包内容，`npm run check:hygiene` 检查受跟踪源码的 UTF-8、LF、行尾空白与制表符。
- `npm run test:ci` 等于 `check:dist` 加 `npm test`；`npm run verify` 运行 `scripts/verify-bundle.mjs` 的包自检（manifest 字段、profile 补丁与随包文件）。
- `npm run verify:installed -- /path/to/consumer` 通过消费者的 Cordis 解析器运行已构建的包；`npm run verify:headless -- /path/to/consumer` 另外带上官方 CLI、隔离 profile 与 loopback 网关；`npm run check:install:pnpm` 在隔离的 pnpm 消费者中安装真实 tar 包。
- 目录结构：`src/index.ts` 与 `src/config.ts` 组装插件与设置；`adapter.ts`、`catalog.ts`、`conversion.ts`、`google.ts` 与 `sdk-types.ts` 负责请求、发现、回放与协议转换；`accounts.ts`、`analytics.ts` 与 `pricing.ts` 负责账号命令、官方历史与价格；`transport.ts`、`free-*.ts` 与 `migrate.ts` 负责 HTTP/代理传输、Free worker 与旧设置迁移；`src/client/` 是浏览器端：注册在 `index.ts`，分区在 `Section.tsx`、`UsagePill.tsx`、`AnalyticsDialog.tsx`、`SidebarPanel.tsx` 与 `page/`，英文与中文文案及主题 token 在 `presentation.ts`。
- 打包：`npm pack` 生成 tar 包。`prepack` 会重新执行 `check:dist`，因此过期的 `lib/` 无法生成 tar 包；`prepublishOnly` 运行 `typecheck` 与 `test:ci`。`lib/build-info.json` 记录包版本，所以改动 `package.json` 后必须在发布前重建 `lib/`。从 GitHub 安装使用的是已提交的 `lib/`，因此影响构建的源码改动在提交前需要执行 `npm run compile`。

## 许可证

MIT © 2026 maxisoft-git。见 [`LICENSE`](LICENSE)。随包发布的第三方代码——pi-ai Host 包、`@google/genai` 桥接、pi-schema 中源自 TypeBox 的规则以及 Bun 运行时包——及其许可证列在 [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)，并复现在 `lib/vendor-licenses.txt` 与 `scripts/licenses/` 中。
