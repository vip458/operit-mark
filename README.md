# 屏幕批注 · Screen Annotate（Operit ToolPkg 插件）

一个给 **Operit2** 用的 ToolPkg 插件：屏幕右侧常驻一个悬浮球，点一下就截屏进入全屏批注层，圈画并写说明后，点「完成」自动把带标注图片和说明放进 Operit2 的聊天输入框（不自动发送，可继续补充后再发）。

## 功能

- **常驻悬浮球**：白色圆形 + 黑色铅笔图标，可拖动；插件启用后自动创建并保持常驻。
- **一键截屏批注**：点悬浮球自动隐藏它 → 截取当前屏幕 → 打开全屏批注层（浅灰底 `#F5F6F8`、纯白 18dp 圆角卡片、强调色 `#FF612E`）。
- **画布工具**：画笔 / 矩形 / 箭头 / 撤销 / 清空，四色可选（橙、黑、蓝、绿），支持说明输入框（最多 400 字）。
- **完成后自动投递**：保存标注图为 JPEG（`/sdcard/MT2/screen_annotate/annotated-<时间戳>.jpg` 并注册到媒体库），经系统分享自动选择 Operit2，把图片放进聊天输入框，并把说明文字追加进输入框（保留原有草稿）。
- **不自动发送**：图片与说明只进入输入框，由你确认后自行发送。
- **投递结果可核验**：点选前确认前台是系统分享选择器、只点文本严格等于 `Operit2` 的条目；点选后确认已进入 Operit2；再按本次文件名校对附件缩略图、回读输入框确认说明已写入。任一步未通过就返回失败并提示，不会误报成功。
- **工具接口**（给 AI / 自动化使用）：`annotate_image`、`annotate_screen`、`ball_quick`、`recent_annotations`。批注界面内部通信（读取待批注底图、界面日志）走插件内部的 `ToolPkg.ipc` 通道，不注册为模型可调用的工具；同一时间只允许一场批注，重复启动会返回 busy。

## 安装

1. 从本仓库的 [Releases](../../releases) 页面下载 `com.operit.screen_annotate-0.4.1.toolpkg`（或自行从源码打包），在 Operit2 中打开 `包管理 → 插件 → 导入` 并选择该文件。

   > .toolpkg 本质上是源码目录的 zip 包。
2. 确认插件已启用。
3. 首次使用时按提示授予 **悬浮窗 / 显示在其他应用上层** 权限（Android 系统设置）。
4. 由于完成后的自动选择依赖无障碍读取分享面板，需要在 Operit2 中保持可用的无障碍/UI 自动化能力。

## 使用流程

1. 屏幕右侧出现白色圆形铅笔悬浮球。
2. 在任意界面点击悬浮球。
3. 进入批注层：用画笔、矩形、箭头圈出重点，可填写说明。
4. 点右上角「完成」。
5. 系统分享面板短暂出现后自动选中 Operit2，并跳回 Operit2 聊天页：
   - 带标注的图片缩略图进入输入框附件栏；
   - 说明文字追加到输入框（保留原有草稿，不覆盖）；
   - 悬浮球恢复显示。
   - 若选择器、接收方、附件、说明任一环节未通过校验，会弹出 toast 提示「截屏批注已保存，但未确认进入 Operit2 输入框」并说明原因，不会谎报成功。
6. 在输入框继续补充内容，自行点击发送（插件不会自动发送）。

## 权限与运行条件

| 条件 | 说明 |
| --- | --- |
| Operit2（ToolPkg API 2.0.1） | 宿主应用，插件运行依赖其 ToolPkg 能力 |
| 悬浮窗权限 | 创建常驻悬浮球与全屏批注层 |
| 无障碍 / UI 自动化 | 完成后读取分享面板并自动点击 Operit2、填入说明文字 |
| 存储访问 | 保存带标注图片到 `/sdcard/MT2/screen_annotate/` |

## 实现要点与限制

- 悬浮球通过 `ToolPkg.ui.floatingWindows.set()` 创建，运行时重建后会由 `registerHostEventHook`（1.5 秒间隔的看门狗）自动重建，避免热更新后的失效窗口。
- 全屏批注层是 Compose DSL 路由 + WebView（Canvas 绘制，导出原分辨率 JPEG，经自定义 URL 回传保存）。
- 完成后的“自动选中 Operit2”不是写死坐标，也不靠模糊文本匹配：先确认前台是系统分享选择器（`com.android.intentresolver` 等解析器 Activity），只接受规范化后完全等于 `Operit2` 的条目并点击其可点击行中心；点击后用 `packageName === app.operit` 确认真正进入 Operit2。不在选择器里时绝不会点任何东西。
- 投递成功必须同时满足：已调起分享 → 识别到分享选择器 → 确认进入 Operit2 → 输入框上方按本次文件名找到附件缩略图 → 说明文字回读校验通过。说明文字写入前先读原草稿，有内容时按「原草稿 + 换行 + 说明」追加。
- **先到先得 + 原子抢占**：悬浮球和 AI 工具（`annotate_image` / `annotate_screen` / `ball_quick`）共用同一个入口闸门；批注进行中再次触发会直接返回 `busy`，不会隐藏悬浮球、不会截屏、也不会覆盖或关闭正在进行的那场批注；取消、清理会话和关窗口都按会话 token 校验。
- **底图读取只给批注界面**：只接受来自批注界面路由上下文的 IPC 调用，其它调用方（含工具沙箱）一律拒绝，模型工具清单里没有读取未确认原图的入口。
- 目前 ToolPkg 公开接口不能构造并发送指定应用的 `ACTION_SEND` Intent，因此仍会短暂出现系统分享面板；没有可用的直接写入输入框附件的公开 API。
- 悬浮球位置目前不跨重启持久化；在分享面板中未找到 Operit2 时会保留面板由用户手动选择。

## 目录结构

```
com.operit.screen_annotate/
├── manifest.json               # ToolPkg 清单（id/version/子包）
├── main.js                     # 注册路由、悬浮球常驻与看门狗
├── packages/
│   └── annotate.js             # 工具实现：截屏、批注、投递输入框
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
zip -r ../dist/com.operit.screen_annotate-0.4.1.toolpkg manifest.json main.js packages ui
```

然后在 Operit2 中 `包管理 → 插件 → 导入` 该 `.toolpkg` 文件。

## 许可证

本项目采用 **GNU General Public License v3.0（GPL-3.0）** 开源，详见 [LICENSE](LICENSE)。

你可以自由使用、修改和分发本软件；如果你分发修改后的版本，需同样以 GPL-3.0 开源并提供对应源代码。
