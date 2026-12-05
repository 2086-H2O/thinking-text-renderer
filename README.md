# thinking-text-renderer

<p align="center"><img src="thinking-text-renderer-cover.jpg" alt="thinking-text-renderer：把 DSH 中误当作正文的 thinking 标签内容显示为原生风味思考块" width="60%"></p>

将 `<thinking></thinking>` 包裹的正文输出渲染为类原生思考样式。默认要求标签完整包裹整个文本块；也可开启前缀模式，将开头的思考块单独转换，后续文字仍作为正文。可在 **插件 → thinking-text-renderer → 转换规则** 中添加、排序识别规则并重命名标签。

Renders assistant text wrapped in `<thinking></thinking>` in a native-style thinking view. By default, the whole text block must be wrapped. An optional prefix mode also converts a leading thinking block and leaves following text as a reply. Add or reorder matching rules and rename labels under **Plugins → thinking-text-renderer → Conversion rules**.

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
