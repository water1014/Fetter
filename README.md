# Fetter · 羁绊

我们的家。一个装在手机里的“小手机”前端，二改自 [SullyOS](https://github.com/qegj567-cloud/SullyOS)（作者 qegj567-cloud）。

## 这是什么
给两个人一起用的一个 App：小手机桌面、聊天、日记、相册、日历、一起听…… 在那之上又加了几样：

- **OpenCode Go**：预设里填 `https://opencode.ai/inference/go/openai/v1`（Anthropic 格式填 `.../go/anthropic/v1`），请求头 `x-opencode-session` 会自动带上（`utils/llmEndpoint.ts`）。
- **画室（NAI 生图）**：`apps/ImageStudioApp.tsx` + `utils/naiImageApi.ts`。设置与生成参数存在本地 `sully.nai.config`；成图可以一键存相册。跟聊天的对接在 `utils/imageStudioChat.ts`：回复里写一行 `【画：英文 tag】`，会变成一张图发回聊天。
- **现实桥**：`apps/RealityBridgeApp.tsx` + `utils/realityBridge.ts` + `native/android/reality-bridge/`。轻权限（开应用 / 亮度 / 音量）+ 无障碍（点击 / 滑动 / 返回 / 读屏）。无障碍需要用户在系统设置里手动开。

## 怎么装
没有电脑：往 main 推一次修改，GitHub Actions 里的 `build-android` 就会云编译。跑完到这次运行的 Artifacts 里下 `fetter-debug-apk`（zip，里面是 `app-debug.apk`）。

## 二改边界
自用随便改；如果要分发，得署名 SullyOS、不商用、原版美术素材不单独抽走。原始指南在 SullyOS 仓库里。
