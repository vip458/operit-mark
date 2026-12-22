# 屏幕批注 · Screen Annotate（Operit ToolPkg 插件）

一个给 **Operit2** 用的 ToolPkg 插件：屏幕右侧常驻一个悬浮球，点一下就截屏进入全屏批注层，圈画并写说明后，点「完成」**立即**通过宿主官方 Chat API 把带标注的图片和说明发送到当前对话，**默认触发 AI 回复**。插件不会把图片/说明只填进聊天输入框让你预览后再决定发送。

## 功能

- **常驻悬浮球**：白色圆形 + 黑色铅笔图标，可拖动；插件启用后自动创建并保持常驻。
- **一键截屏批注**：点悬浮球自动隐藏它 → 截取当前屏幕 → 打开全屏批注层（浅灰底 `#F5F6F8`、纯白 18dp 圆角卡片、强调色 `#FF612E`）。
- **画布工具**：画笔 / 矩形 / 箭头 / 撤销 / 清空，四色可选（橙、黑、蓝、绿），支持说明输入框（最多 400 字）。
- **完成即发送（不是填输入框）**：保存标注图为 JPEG（`/sdcard/MT2/screen_annotate/annotated-<时间戳>.jpg` 并注册到媒体库），随后调用 `Tools.Chat.sendMessage` 把「图片附件 + 说明文字」作为一条真实用户消息提交到当前对话（`runtime: "main"`，`turn.kind` 默认 `execute` **立即触发 AI 回复**，传 `turn: "record"` 则只记录进历史、不触发回复）。用户无法先在输入框预览再决定是否发送；如需先确认内容，请用 `annotate_image` / `annotate_screen` 单独保存，再用 `deliver_annotation` 发送。
- **真实回执校验**：只有宿主回执 `outcome.type === "committed"` 且 `outcome.status === "completed"`、并带有 `userMessageTimestamp` 才算成功；否则原样返回失败原因（不谎报成功）。
- **工具接口**（给 AI / 自动化使用）：
  - `annotate_image(imagePath, note?, timeoutMs?)`：对已有图片打开批注层，只保存不发送；
  - `annotate_screen(delayMs?, note?, timeoutMs?)`：延时提示后截屏批注，只保存不发送；
  - `deliver_annotation(savedPath, note?, chatId?, turn?)`：把已保存的带标注图片与说明发送到当前/指定对话（可用来重试投递）；
  - `ball_quick(note?, timeoutMs?, turn?)`：悬浮球快捷流程（截屏 → 批注 → 发送 → 恢复悬浮球）；
  - `recent_annotations(limit?)`、`ball_reset`（重建悬浮球）。
- **按入口显示文案**：批注层标题下方与说明框提示随入口变化——`ball_quick`（悬浮球）显示「点完成即发送到当前对话」；`annotate_image` / `annotate_screen` 只保存，显示「完成后保存（不发送到对话）」与「图片保存到本机，说明随工具结果返回」。说明不会写入图片文件，日后直接查看保存的图片时无法从中找回说明；临时结果文件会被清理。
- 批注界面内部通信（读取待批注底图、界面日志）走插件内部的 `ToolPkg.ipc` 通道，不注册为模型可调用的工具；同一时间只允许一场批注，重复启动会返回 busy。

## 安装

1. 从本仓库的 [Releases](../../releases) 页面下载 `com.operit.screen_annotate-0.5.3.toolpkg`（或自行从源码打包），在 Operit2 中打开 `包管理 → 插件 → 导入` 并选择该文件。

   > .toolpkg 本质上是源码目录的 zip 包。
2. 确认插件已启用。
3. 首次使用时按提示授予 **悬浮窗 / 显示在其他应用上层** 权限（Android 系统设置）。

## 使用流程

1. 屏幕右侧出现白色圆形铅笔悬浮球。
2. 在任意界面点击悬浮球。
3. 进入批注层：用画笔、矩形、箭头圈出重点，可填写说明。
4. 点右上角「完成」后**立即**把带标注图片与说明发送到当前对话（默认触发 AI 回复，进不到输入框预览）：
   - 悬浮球自动恢复显示；
   - 返回结果包含对话 id、`userMessageTimestamp` 与回执状态；
   - 若发送失败，会保留已保存图片并返回真实错误，可调用 `deliver_annotation`（可传 `chatId` 指定对话、`turn: "record"` 只记录不触发回复）重试。

## 权限与运行条件

| 条件 | 说明 |
| --- | --- |
| Operit2（ToolPkg API 2.0.1） | 宿主应用，插件运行依赖其 ToolPkg 能力（含 `Tools.Chat.sendMessage`） |
| 悬浮窗权限 | 创建常驻悬浮球与全屏批注层 |
| 存储访问 | 保存带标注图片到 `/sdcard/MT2/screen_annotate/` |
| 当前对话 | 打开一个对话后再使用；投递默认发到当前对话 |

## 实现要点与限制

- 悬浮球通过 `ToolPkg.ui.floatingWindows.set()` 创建；1.5 秒间隔的看门狗不再相信内存里的“已创建”标志，而是每次用 `floatingWindows.list()` 查实际窗口：窗口不存在就重建、存在但被隐藏且当前无批注会话就恢复显示；插件每次（重）加载还会强制重建一次，避免宿主重载后旧窗口还在列表里却不再渲染（看起来就是“球没了”）。仍然看不到时可用工具 `ball_reset` 手动重建。
- 全屏批注层是 Compose DSL 路由 + WebView（Canvas 绘制，导出原分辨率 JPEG，经自定义 URL 回传保存）。
- **投递改用宿主 Chat API**：旧版「系统分享面板 → 无障碍写输入框」链路依赖分享选择器、前台包名、无障碍节点与输入框焦点，任一环节变化就会导致说明写不进去。新版直接调用 `Tools.Chat.sendMessage({ kind: "submit", chatId, runtime: "main", input: { text, attachments, replyToMessageTimestamp: null }, turn, notifyReply: false })`，由宿主把用户消息持久化并交给 AI，再用回执校验是否真正落库，不再依赖无障碍与分享面板。
- 附件字段：`{ filePath: /storage/emulated/0/... , vfsPath: /virtual/android/sdcard/... , fileName, mimeType, fileSize, content: "", nodeId: null }`。
- 若当前对话正在执行 AI 回合，宿主会返回 `Conversation is executing`；插件会短暂重试后原样返回该错误。经悬浮球发起的批注流程通常在对话空闲时完成，不受影响；若 AI 在自己回合内调用 `annotate_screen`，需要等本回合结束再调用 `deliver_annotation` 投递。
- **先到先得 + 原子抢占**：悬浮球和 AI 工具（`annotate_image` / `annotate_screen` / `ball_quick`）共用同一个入口闸门；批注进行中再次触发会直接返回 `busy`，不会隐藏悬浮球、不会截屏、也不会覆盖或关闭正在进行的那场批注；取消、清理会话和关窗口都按会话 token 校验。
- **底图读取只给批注界面**：只接受来自批注界面路由上下文的 IPC 调用，其它调用方（含工具沙箱）一律拒绝，模型工具清单里没有读取未确认原图的入口。
- 截屏纳入会话锁：`annotate_screen` / `ball_quick` 在提示、隐藏悬浮球、截屏之前就先抢占会话锁，备用截屏文件按会话 token 命名（`_capture-<token>.png`），各次调用只清理自己生成的文件，并发调用不会互相覆盖或误删。
- 悬浮球位置目前不跨重启持久化。

## 目录结构

```
com.operit.screen_annotate/
├── manifest.json               # ToolPkg 清单（id/version/子包）
├── main.js                     # 注册路由、悬浮球常驻与看门狗
├── packages/
│   └── annotate.js             # 工具实现：截屏、批注、Chat API 投递
├── ui/
│   ├── ball.ui.js              # 常驻悬浮球（Compose DSL）
│   ├── annotator.ui.js         # 全屏批注层（WebView + Canvas）
│   ├── capture_hint.ui.js      # 延时截屏提示浮窗
│   └── annotate_home.ui.js     # 工具箱首页
```

打包产物（`.toolpkg`）不纳入仓库，随版本发布在 Releases。

## 开发与打包

源码即插件目录。修改后可如下打包：

```sh
cd com.operit.screen_annotate
zip -r ../dist/com.operit.screen_annotate-0.5.3.toolpkg manifest.json main.js packages ui
```

然后在 Operit2 中 `包管理 → 插件 → 导入` 该 `.toolpkg` 文件。

## 许可证

本项目采用 **GNU General Public License v3.0（GPL-3.0）** 开源，详见 [LICENSE](LICENSE)。

你可以自由使用、修改和分发本软件；如果你分发修改后的版本，需同样以 GPL-3.0 开源并提供对应源代码。
