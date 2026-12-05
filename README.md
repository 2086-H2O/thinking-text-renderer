# thinking-text-renderer

<p align="center"><img src="thinking-text-renderer-cover.jpg" alt="thinking-text-renderer：把 DSH 中误当作正文的 thinking 标签内容显示为原生风味思考块" width="40%"></p>

将 `<thinking></thinking>` 包裹的正文输出渲染为类原生思考样式。仅在 DSH 视图层生效，以防 agent 或中转站搞错消息类型。可在 **插件 → thinking-text-renderer → 转换规则** 中添加、排序识别规则并重命名标签。

Renders assistant text wrapped in `<thinking></thinking>` in a native-style thinking view. It only changes the DSH view, in case an agent or gateway gets the message type wrong. Add or reorder matching rules and rename labels under **Plugins → thinking-text-renderer → Conversion rules**.

## 安装 / Install

在 DSH 的 **插件 → 添加插件** 中输入 GitHub 安装源：

```text
github:2086-H2O/thinking-text-renderer
```

或使用命令行：

```bash
dsh plugin --profile <profile> add github:2086-H2O/thinking-text-renderer
```

In DSH, open **Plugins → Add plugin** and enter the GitHub source above. The package includes its prebuilt browser entry, so no local build step is needed. The same source can be installed from Windows, macOS, or Linux.
