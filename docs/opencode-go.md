# OpenCode Go 接入

## 填在哪
设置 → API 预设 → 新建 / 编辑。

### OpenAI 兼容格式（默认，推荐）
- 名称：`OpenCode Go`
- Base URL：`https://opencode.ai/inference/go/openai/v1`
- API Key：Console → API keys 建的 `oc_sk_…`
- 模型：填 Go 页面里列出的模型名；也可先看 `https://opencode.ai/inference/go/v1/models`

### Anthropic 格式（可选）
- Base URL：`https://opencode.ai/inference/go/anthropic/v1`
- 会自动补 `/messages`

## 代码已经处理的地方
`utils/llmEndpoint.ts` 加了 `isOpenCodeEndpoint / openCodeSessionId / withOpenCodeSession`，
`utils/anthropicApi.ts` 的 `fetchLlm` 在发请求前会把 `x-opencode-session` 塞进请求头。

会话 ID 存在 localStorage 的 `sully.opencode.session`，一个安装固定一个，不用你管。
这个头省不掉：不带的话网关直接 400 MissingSessionID。
