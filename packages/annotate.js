/*
METADATA
{
  "name": "ScreenAnnotate",
  "api_version": "2.0.1",
  "display_name": { "zh": "屏幕批注工具" },
  "description": "截屏或对已有图片进行圈画批注，并通过宿主 Chat API 把带标注的图片和说明直接发送到当前对话。",
  "author": ["Operit"],
  "category": "TOOLS",
  "tools": [
    {
      "name": "annotate_image",
      "description": "对一张已有图片（VFS 路径或 /sdcard/...、/storage/emulated/0/... 路径）打开全屏悬浮批注层：用户用画笔/矩形/箭头圈画并填写说明，点完成后返回带标注的 JPEG 路径、说明与媒体注册信息。只保存不发送；要发送请再调用 deliver_annotation。会阻塞等待用户完成（默认最多 180 秒）。",
      "parameters": [
        { "name": "imagePath", "description": "要批注的图片路径", "type": "string", "required": true },
        { "name": "note", "description": "预填到说明输入框的文字", "type": "string", "required": false },
        { "name": "timeoutMs", "description": "等待用户完成的最长时间（毫秒），默认 180000", "type": "number", "required": false }
      ]
    },
    {
      "name": "annotate_screen",
      "description": "截取当前屏幕，然后在全屏悬浮层里批注并返回带标注图片。可先显示一个提示小浮窗并等待 delayMs（默认 3000 毫秒）让用户切到要批注的界面；随后自动隐藏提示、截屏并打开批注层。只保存不发送；要发送请再调用 deliver_annotation。会阻塞等待用户完成。",
      "parameters": [
        { "name": "delayMs", "description": "截屏前等待切屏的时间（毫秒，0-8000），默认 3000", "type": "number", "required": false },
        { "name": "note", "description": "预填到说明输入框的文字", "type": "string", "required": false },
        { "name": "timeoutMs", "description": "等待用户批注的最长时间（毫秒），默认 180000", "type": "number", "required": false }
      ]
    },
    {
      "name": "deliver_annotation",
      "description": "把一张已保存的带标注图片连同说明文字，通过宿主 Chat API 发送到指定的当前对话（默认当前对话）。默认会作为用户消息提交并触发 AI 回复；turn 传 \"record\" 时只记录到对话历史、不触发 AI 回复。返回真实回执校验结果。",
      "parameters": [
        { "name": "savedPath", "description": "带标注图片路径（VFS 或 /storage/emulated/0/... 路径）", "type": "string", "required": true },
        { "name": "note", "description": "随图片一起发送的说明文字", "type": "string", "required": false },
        { "name": "chatId", "description": "目标对话 id，默认当前对话", "type": "string", "required": false },
        { "name": "turn", "description": "execute（默认，发送并触发 AI 回复）或 record（只记录不触发回复）", "type": "string", "required": false }
      ]
    },
    {
      "name": "recent_annotations",
      "description": "列出最近保存的带标注图片（供面板显示或 AI 查看历史）。",
      "parameters": [
        { "name": "limit", "description": "最多返回条数，默认 5", "type": "number", "required": false }
      ]
    },
    {
      "name": "ball_reset",
      "description": "重建常驻悬浮球窗口（悬浮球被系统/宿主收走，或插件更新后旧窗口失效看不到球时用来恢复）。",
      "parameters": []
    },
    {
      "name": "submit_annotation",
      "description": "保存批注界面导出的带标注图片并登记结果（供批注界面调用）。",
      "parameters": [
        { "name": "token", "description": "会话 token", "type": "string", "required": true },
        { "name": "dataURL", "description": "data:image/...;base64,... 格式的标注图", "type": "string", "required": true },
        { "name": "note", "description": "用户填写的说明", "type": "string", "required": false },
        { "name": "width", "description": "图片宽度", "type": "number", "required": false },
        { "name": "height", "description": "图片高度", "type": "number", "required": false },
        { "name": "shapes", "description": "标注数量", "type": "number", "required": false }
      ]
    },
    {
      "name": "cancel_annotation",
      "description": "取消当前批注会话（供批注界面取消按钮调用）。",
      "parameters": [
        { "name": "token", "description": "会话 token", "type": "string", "required": false }
      ]
    },
    {
      "name": "ball_quick",
      "description": "悬浮球快捷流程：隐藏悬浮球、截取当前屏幕、打开全屏悬浮批注层；用户点完成后，把带标注图片连同说明通过宿主 Chat API 直接发送到当前对话（默认触发 AI 回复，turn 传 \"record\" 只记录不触发），并校验真实回执；随后恢复悬浮球。",
      "parameters": [
        { "name": "note", "description": "预填到说明输入框的文字", "type": "string", "required": false },
        { "name": "timeoutMs", "description": "等待批注的最长时间（毫秒），默认 180000", "type": "number", "required": false },
        { "name": "turn", "description": "execute（默认，发送并触发 AI 回复）或 record（只记录不触发回复）", "type": "string", "required": false }
      ]
    }
  ]
}
*/

var OUT_VFS = "/virtual/android/sdcard/MT2/screen_annotate";
var OUT_PHYS = "/storage/emulated/0/MT2/screen_annotate";
var ROUTE_ANNOTATOR = "toolpkg:com.operit.screen_annotate:ui:annotator";
var ROUTE_HINT = "toolpkg:com.operit.screen_annotate:ui:capture_hint";
var WINDOW_ID = "annotator";
var HINT_ID = "annotate_hint";
var BALL_ID = "annotate_ball";

function configDir() {
  return getPluginConfigDir();
}

function sessionPath() {
  return configDir() + "/current-session.json";
}

function resultPath(token) {
  return configDir() + "/result-" + String(token) + ".json";
}

function errText(e) {
  return String(e && e.message ? e.message : e);
}

function normalizeVfs(p) {
  if (!p) return p;
  var s = String(p).trim();
  if (s.indexOf("/virtual/") === 0) return s;
  if (s.indexOf("/storage/emulated/0/") === 0) return "/virtual/android/sdcard/" + s.slice("/storage/emulated/0/".length);
  if (s.indexOf("/sdcard/") === 0) return "/virtual/android/sdcard/" + s.slice("/sdcard/".length);
  return s;
}

function physicalOf(vfs) {
  var s = String(vfs || "");
  if (s.indexOf("/virtual/android/sdcard/") === 0) return "/storage/emulated/0/" + s.slice("/virtual/android/sdcard/".length);
  return s;
}

async function fileExists(p) {
  try {
    var r = await Tools.Files.exists(p);
    return !!(r && r.exists);
  } catch (e) {
    return false;
  }
}

function textOfRead(r) {
  if (r && typeof r === "object" && r.content !== undefined) return r.content;
  return r;
}

async function readJson(p) {
  try {
    var r = await Tools.Files.read(p);
    var txt = textOfRead(r);
    if (typeof txt !== "string" || !txt.length) return null;
    return JSON.parse(txt);
  } catch (e) {
    return null;
  }
}

async function writeJson(p, obj) {
  var text = JSON.stringify(obj);
  try { await Tools.Files.deleteFile(p, false); } catch (e0) {}
  await Tools.Files.create(p, text);
}

async function deleteQuiet(p) {
  try { await Tools.Files.deleteFile(p, false); } catch (e) {}
}

function makeToken() {
  return "a" + Date.now().toString(36) + Math.floor(Math.random() * 1000000).toString(36);
}

function parseShotPath(r) {
  if (!r) return null;
  if (typeof r === "string") return r;
  if (typeof r.data === "string") return r.data;
  if (r.data && typeof r.data.data === "string") return r.data.data;
  if (r.data && typeof r.data.path === "string") return r.data.path;
  if (typeof r.path === "string") return r.path;
  return null;
}

function mimeFromPath(p) {
  var lower = String(p || "").toLowerCase();
  if (lower.slice(-4) === ".png") return "image/png";
  if (lower.slice(-5) === ".webp") return "image/webp";
  if (lower.slice(-4) === ".gif") return "image/gif";
  return "image/jpeg";
}

function sizeOfInfo(info) {
  if (!info) return 0;
  if (typeof info.size === "number") return info.size;
  if (info.data && typeof info.data.size === "number") return info.data.size;
  return 0;
}

// ———————————— 结果保存 ————————————

async function submit_annotation(args) {
  var s = await readJson(sessionPath());
  if (!s || !s.token) return { ok: false, error: "会话不存在" };
  if (!args || String(args.token) !== String(s.token)) return { ok: false, error: "会话 token 不匹配" };
  var dataUrl = args && args.dataURL ? String(args.dataURL) : "";
  var m = /^data:([^;]+);base64,(.*)$/.exec(dataUrl);
  if (!m) return { ok: false, error: "无效的图片数据", len: dataUrl.length };
  var mime = m[1];
  var ext = mime.indexOf("png") >= 0 ? "png" : "jpg";
  var ts = Date.now();
  var fileName = "annotated-" + ts + "." + ext;
  var outPath = OUT_VFS + "/" + fileName;
  try {
    await Tools.Files.mkdir(OUT_VFS, true);
    var wr = await Tools.Files.writeBinary(outPath, m[2]);
    var info = null;
    var media = null;
    var errors = [];
    try { info = await Tools.Files.info(outPath); } catch (e1) { errors.push("info:" + errText(e1)); }
    try { media = await Tools.Media.registerFromPath({ type: "image", path: outPath }); } catch (e2) { errors.push("media:" + errText(e2)); }
    var note = args.note !== undefined && args.note !== null ? String(args.note) : (s.note || "");
    var payload = {
      ok: true,
      savedPath: outPath,
      physicalPath: physicalOf(outPath),
      fileName: fileName,
      fileSize: sizeOfInfo(info),
      mime: mime,
      note: note,
      width: Number(args.width) || 0,
      height: Number(args.height) || 0,
      shapes: Number(args.shapes) || 0,
      sourcePath: s.imagePath,
      source: s.source || "image",
      info: info,
      media: media,
      errors: errors,
      at: ts
    };
    await writeJson(resultPath(s.token), payload);
    return { ok: true, savedPath: outPath, media: media, info: info, write: wr, errors: errors };
  } catch (e) {
    return { ok: false, error: errText(e) };
  }
}

// ———————————— 会话与锁 ————————————

function sessionTimeoutMs(s) {
  var t = Number(s && s.timeoutMs);
  if (!t || t < 5000) t = 180000;
  return Math.min(600000, Math.max(5000, t));
}

// 会话是否仍在有效期内（有效期 = 该会话的等待超时 + 5 秒宽限）。
function sessionIsActive(s) {
  if (!s || !s.token) return false;
  var age = Date.now() - Number(s.createdAt || 0);
  if (age < 0) return true;
  return age < sessionTimeoutMs(s) + 5000;
}

async function cancel_annotation(args) {
  var s = await readJson(sessionPath());
  if (!s || !s.token) return { ok: true, cancelled: true, stale: true };
  var tok = args && args.token !== undefined && args.token !== null ? String(args.token) : "";
  if (!tok || tok !== String(s.token)) {
    return { ok: false, error: "会话 token 不匹配，已忽略取消请求" };
  }
  try {
    await writeJson(resultPath(s.token), { ok: false, cancelled: true, error: "用户取消批注", at: Date.now() });
  } catch (e) {}
  try { await ToolPkg.ui.floatingWindows.close(WINDOW_ID); } catch (e2) {}
  return { ok: true, cancelled: true };
}

async function ipcSessionLock(action, token, timeoutMs) {
  try {
    if (ToolPkg && ToolPkg.ipc && ToolPkg.ipc.call) {
      var r = await ToolPkg.ipc.call("annotate.session_lock", { action: action, token: token, timeoutMs: timeoutMs });
      if (r && typeof r === "object") return r;
    }
  } catch (e) {}
  return null;
}

// 统一入口闸门：main 里的原子锁优先，再补一层会话文件检查（跨重启兜底）。
async function acquireSession(token, timeoutMs) {
  var ipcRes = await ipcSessionLock("acquire", token, timeoutMs);
  if (ipcRes && !ipcRes.ok) {
    return { ok: false, busy: true, error: ipcRes.error || "已有批注正在进行中，请先完成或取消后再试" };
  }
  var existing = await readJson(sessionPath());
  if (existing && existing.token && existing.token !== token && sessionIsActive(existing)) {
    if (ipcRes && ipcRes.acquired) await ipcSessionLock("release", token, 0);
    return { ok: false, busy: true, error: "已有批注正在进行中，请先完成或取消后再试" };
  }
  return { ok: true, acquired: true };
}

async function releaseSession(token) {
  await ipcSessionLock("release", token, 0);
}

// 清理只作用于本次会话：会话文件已被其它会话接管时不关闭窗口、不删别人的会话。
async function cleanupOwnSession(token) {
  var cur = await readJson(sessionPath());
  if (!cur || String(cur.token) === String(token)) {
    try { await ToolPkg.ui.floatingWindows.close(WINDOW_ID); } catch (e) {}
    await deleteQuiet(sessionPath());
  }
}

async function hasActiveSession() {
  var probe = await ipcSessionLock("probe");
  if (probe && probe.busy) return true;
  var s = await readJson(sessionPath());
  return !!(s && s.token && sessionIsActive(s));
}

// 生成 token 并原子抢占会话锁。必须在隐藏悬浮球 / 弹提示 / 截屏之前调用，
// 这样「截屏」也属于同一场会话，不会被并发的另一场调用覆盖或清理。
async function beginSession(lockTimeoutMs) {
  var token = makeToken();
  var gate = await acquireSession(token, lockTimeoutMs);
  if (!gate.ok) {
    return { ok: false, busy: true, error: gate.error || "已有批注正在进行中，请先完成或取消后再试" };
  }
  return { ok: true, token: token };
}

// 已持有会话锁（beginSession 成功）后执行：写会话 → 打开批注层 → 等待结果 → 按 token 清理并释放锁。
async function runAnnotatorWithToken(opts, token) {
  var fw = ToolPkg.ui.floatingWindows;
  var timeoutMs = Math.max(5000, Math.min(600000, Number(opts.timeoutMs) || 180000));
  var session = {
    token: token,
    imagePath: opts.imagePath,
    note: opts.note || "",
    source: opts.source || "image",
    timeoutMs: timeoutMs,
    createdAt: Date.now()
  };
  await writeJson(sessionPath(), session);
  await deleteQuiet(resultPath(token));
  // 回读确认会话文件仍属于本次 token，防止并行调用互相覆盖。
  var written = await readJson(sessionPath());
  if (!written || String(written.token) !== String(token)) {
    await releaseSession(token);
    return { ok: false, busy: true, error: "批注会话被其它调用抢占，已中止" };
  }
  // 此时本调用持有会话锁，残留的旧批注窗口可以安全关闭（首次创建会失败，忽略即可）。
  try { await fw.close(WINDOW_ID); } catch (e0) {}
  var openError = null;
  try {
    await fw.open({
      id: WINDOW_ID,
      route: ROUTE_ANNOTATOR,
      fill: true,
      state: { token: token },
      options: { clickThrough: false, focusable: true }
    });
  } catch (e1) {
    openError = errText(e1);
  }
  if (openError) {
    await cleanupOwnSession(token);
    await releaseSession(token);
    return { ok: false, error: "打开批注悬浮层失败：" + openError };
  }
  var started = Date.now();
  var rp = resultPath(token);
  var result = null;
  while (Date.now() - started < timeoutMs) {
    if (await fileExists(rp)) {
      result = await readJson(rp);
      break;
    }
    await Tools.System.sleep(250);
  }
  await cleanupOwnSession(token);
  await releaseSession(token);
  await deleteQuiet(rp);
  if (!result) {
    return { ok: false, error: "等待批注超时（" + timeoutMs + "ms）", timeout: true, elapsedMs: Date.now() - started };
  }
  if (result.cancelled) {
    return { ok: false, cancelled: true, error: "用户取消了批注" };
  }
  if (!result.ok) {
    return { ok: false, error: result.error || "保存批注失败", detail: result };
  }
  return {
    ok: true,
    savedPath: result.savedPath,
    physicalPath: result.physicalPath,
    fileName: result.fileName,
    fileSize: result.fileSize || 0,
    mime: result.mime,
    note: result.note || "",
    width: result.width || 0,
    height: result.height || 0,
    shapes: result.shapes || 0,
    sourcePath: result.sourcePath || opts.imagePath,
    source: result.source || "image",
    media: result.media || null,
    info: result.info || null,
    errors: result.errors || [],
    elapsedMs: Date.now() - started
  };
}

// 只用于 annotate_image（不需要先截屏）：自己抢锁后直接执行。
async function runAnnotator(opts) {
  var timeoutMs = Math.max(5000, Math.min(600000, Number(opts.timeoutMs) || 180000));
  var begin = await beginSession(timeoutMs);
  if (!begin.ok) return begin;
  return await runAnnotatorWithToken(opts, begin.token);
}

// ———————————— 通过宿主 Chat API 投递 ————————————

async function resolveCurrentChatId(preferred) {
  if (preferred) return { ok: true, chatId: String(preferred) };
  var list = null;
  try { list = await Tools.Chat.listChats({ limit: 50 }); } catch (e) { return { ok: false, error: "读取对话列表失败：" + errText(e) }; }
  if (!list) return { ok: false, error: "宿主未返回对话列表" };
  if (list.currentChatId) return { ok: true, chatId: String(list.currentChatId) };
  var chats = list.chats || [];
  for (var i = 0; i < chats.length; i++) {
    if (chats[i] && chats[i].isCurrent && chats[i].id) return { ok: true, chatId: String(chats[i].id) };
  }
  return { ok: false, error: "没有当前对话：请先在 Operit 中打开一个对话" };
}

// 把带标注图片 + 说明作为真实用户消息发送到当前对话，并校验宿主回执。
async function deliverToChat(savedPath, note, opts) {
  opts = opts || {};
  var vfsPath = normalizeVfs(savedPath);
  var out = {
    ok: false,
    delivered: false,
    chatId: null,
    userMessageTimestamp: null,
    aiResponse: null,
    text: String(note === undefined || note === null ? "" : note),
    turn: opts.turn === "record" ? "record" : "execute",
    attachment: null,
    error: null
  };
  if (!vfsPath) { out.error = "缺少图片路径"; return out; }
  var exists = await fileExists(vfsPath);
  if (!exists) { out.error = "图片不存在：" + String(savedPath); return out; }
  var info = null;
  try { info = await Tools.Files.info(vfsPath); } catch (e0) {}
  var fileSize = sizeOfInfo(info);
  var fileName = String(vfsPath).split("/").pop();
  var mimeType = mimeFromPath(fileName);
  var physical = physicalOf(vfsPath);
  out.attachment = { filePath: physical, vfsPath: vfsPath, fileName: fileName, mimeType: mimeType, fileSize: fileSize };
  var chatRes = await resolveCurrentChatId(opts.chatId ? String(opts.chatId) : "");
  if (!chatRes.ok) { out.error = chatRes.error; return out; }
  var chatId = chatRes.chatId;
  out.chatId = chatId;
  var request = {
    kind: "submit",
    chatId: chatId,
    runtime: "main",
    input: {
      text: out.text,
      attachments: [{
        filePath: physical,
        vfsPath: vfsPath,
        fileName: fileName,
        mimeType: mimeType,
        fileSize: fileSize,
        content: "",
        nodeId: null
      }],
      replyToMessageTimestamp: null
    },
    turn: out.turn === "record" ? { kind: "record_only" } : { kind: "execute" },
    notifyReply: false
  };
  var receipt = null;
  var lastError = null;
  for (var attempt = 0; attempt < 4; attempt++) {
    try {
      receipt = await Tools.Chat.sendMessage(request);
      lastError = null;
      break;
    } catch (e) {
      lastError = errText(e);
      var busy = /executing|busy|正在执行|进行中/i.test(lastError);
      if (!busy || attempt === 3) break;
      await Tools.System.sleep(1500);
    }
  }
  if (lastError) {
    out.error = "发送到当前对话失败：" + lastError;
    return out;
  }
  out.receipt = receipt ? { chatId: receipt.chatId, sentAt: receipt.sentAt, outcome: receipt.outcome } : null;
  if (!receipt || !receipt.outcome) {
    out.error = "宿主未返回有效回执";
    return out;
  }
  if (receipt.outcome.type !== "committed" || receipt.outcome.status !== "completed") {
    out.error = "消息未完成提交：outcome=" + JSON.stringify(receipt.outcome);
    return out;
  }
  if (receipt.outcome.userMessageTimestamp === undefined || receipt.outcome.userMessageTimestamp === null) {
    out.error = "回执缺少用户消息记录（userMessageTimestamp）";
    return out;
  }
  out.ok = true;
  out.delivered = true;
  out.chatId = receipt.chatId || chatId;
  out.userMessageTimestamp = receipt.outcome.userMessageTimestamp;
  out.aiResponse = receipt.aiResponse !== undefined ? receipt.aiResponse : null;
  return out;
}

async function deliver_annotation(args) {
  var savedPath = args && (args.savedPath || args.imagePath) ? String(args.savedPath || args.imagePath) : "";
  if (!savedPath) return { ok: false, error: "缺少参数 savedPath" };
  return await deliverToChat(savedPath, args && args.note !== undefined ? String(args.note) : "", {
    chatId: args && args.chatId ? String(args.chatId) : "",
    turn: args && args.turn ? String(args.turn) : "execute"
  });
}

// ———————————— 截屏辅助 ————————————

// 备用截屏每次都写入独立的临时文件（按本次会话 token 命名），并发调用之间不会互相覆盖或误删。
async function captureScreen(token) {
  var shotPath = null;
  var captureError = null;
  try {
    var r = await toolCall("capture_screenshot", {});
    shotPath = parseShotPath(r);
  } catch (e3) {
    captureError = errText(e3);
  }
  var vfs = shotPath ? normalizeVfs(shotPath) : "";
  var fallbackName = "_capture-" + String(token || makeToken()) + ".png";
  var fallbackVfs = OUT_VFS + "/" + fallbackName;
  if (!vfs || !(await fileExists(vfs))) {
    try {
      await Tools.Files.mkdir(OUT_VFS, true);
      await deleteQuiet(fallbackVfs);
      var a = new Android();
      await a.deviceController.takeScreenshot(OUT_PHYS + "/" + fallbackName);
      await Tools.System.sleep(150);
      if (await fileExists(fallbackVfs)) {
        vfs = fallbackVfs;
        captureError = null;
      }
    } catch (e4) {
      captureError = (captureError ? captureError + " | " : "") + errText(e4);
    }
  }
  if (!vfs || !(await fileExists(vfs))) {
    return { ok: false, error: "截屏失败：" + (captureError || "未生成截图文件") };
  }
  return { ok: true, vfs: vfs, temp: vfs === fallbackVfs };
}

// ———————————— 工具实现 ————————————

async function annotate_image(args) {
  var rawPath = args && args.imagePath ? String(args.imagePath) : "";
  if (!rawPath) return { ok: false, error: "缺少参数 imagePath" };
  var vfs = normalizeVfs(rawPath);
  if (!(await fileExists(vfs))) return { ok: false, error: "图片不存在：" + rawPath, normalized: vfs };
  return await runAnnotator({
    imagePath: vfs,
    note: args && args.note ? String(args.note) : "",
    timeoutMs: args && args.timeoutMs ? Number(args.timeoutMs) : 180000,
    source: "image"
  });
}

async function annotate_screen(args) {
  var fw = ToolPkg.ui.floatingWindows;
  // 入口统一闸门：已有批注进行中时直接拒绝，不弹提示浮窗、不截屏，避免干扰正在进行的批注。
  if (await hasActiveSession()) {
    return { ok: false, busy: true, error: "已有批注正在进行中，请先完成或取消后再试" };
  }
  var delayRaw = args && args.delayMs !== undefined ? Number(args.delayMs) : 3000;
  var delay = isNaN(delayRaw) ? 3000 : Math.max(0, Math.min(8000, delayRaw));
  var timeoutMs = Math.max(5000, Math.min(600000, Number(args && args.timeoutMs) || 180000));
  // 先抢会话锁，再弹提示/截屏：整场调用（含提示等待与截屏）期间都持有锁。
  var begin = await beginSession(Math.min(600000, timeoutMs + delay + 15000));
  if (!begin.ok) return begin;
  var token = begin.token;
  var vfs = null;
  var tempUsed = false;
  var handedOff = false;
  try {
    if (delay > 0) {
      try { await fw.close(HINT_ID); } catch (e0) {}
      try {
        await fw.open({
          id: HINT_ID,
          route: ROUTE_HINT,
          fill: false,
          state: { seconds: Math.ceil(delay / 1000) },
          options: { x: 36, y: 110, width: 286, height: 78, draggable: true, focusable: false }
        });
      } catch (e1) {}
      await Tools.System.sleep(delay);
      try { await fw.close(HINT_ID); } catch (e2) {}
      await Tools.System.sleep(280);
    }
    var cap = await captureScreen(token);
    if (!cap.ok) return { ok: false, error: cap.error };
    vfs = cap.vfs;
    tempUsed = !!cap.temp;
    handedOff = true;
    return await runAnnotatorWithToken({
      imagePath: vfs,
      note: args && args.note ? String(args.note) : "",
      timeoutMs: timeoutMs,
      source: "screen"
    }, token);
  } finally {
    if (tempUsed && vfs) await deleteQuiet(vfs);
    if (!handedOff) {
      try { await fw.close(HINT_ID); } catch (e3) {}
      await releaseSession(token);
    }
  }
}

async function recent_annotations(args) {
  var limit = Math.max(1, Math.min(20, Number(args && args.limit) || 5));
  try {
    var res = await Tools.Files.list(OUT_VFS);
    var entries = (res && res.entries) ? res.entries : [];
    var items = [];
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      if (!e || e.isDirectory) continue;
      var n = String(e.name || "");
      if (n.indexOf("annotated-") !== 0) continue;
      if (!/\.(jpg|jpeg|png)$/i.test(n)) continue;
      items.push({ name: n, size: Number(e.size) || 0, time: Number(e.lastModified) || 0 });
    }
    items.sort(function (a, b) { return b.time - a.time; });
    return { ok: true, items: items.slice(0, limit), dir: OUT_PHYS };
  } catch (e) {
    return { ok: true, items: [], dir: OUT_PHYS };
  }
}

async function ball_reset(args) {
  try {
    if (ToolPkg && ToolPkg.ipc && ToolPkg.ipc.call) {
      var r = await ToolPkg.ipc.call("annotate.ball_reset", {});
      if (r && typeof r === "object") return r;
    }
    return { ok: false, error: "宿主未响应重建请求" };
  } catch (e) {
    return { ok: false, error: "重建悬浮球失败：" + errText(e) };
  }
}

async function ball_quick(args) {
  var fw = ToolPkg.ui.floatingWindows;
  // 入口统一闸门：已有批注进行中时直接拒绝，不隐藏悬浮球、不截屏。
  if (await hasActiveSession()) {
    return { ok: false, busy: true, error: "已有批注正在进行中，请先完成或取消后再试" };
  }
  var timeoutMs = Math.max(5000, Math.min(600000, Number(args && args.timeoutMs) || 180000));
  // 先抢会话锁，再隐藏悬浮球并截屏：截屏与临时文件都归属于本场会话。
  var begin = await beginSession(Math.min(600000, timeoutMs + 15000));
  if (!begin.ok) return begin;
  var token = begin.token;
  var vfs = null;
  var tempUsed = false;
  var handedOff = false;
  try {
    try { await fw.hide(BALL_ID); } catch (e0) {}
    await Tools.System.sleep(220);
    var cap = await captureScreen(token);
    if (!cap.ok) {
      try { await fw.show(BALL_ID); } catch (e1) {}
      return { ok: false, error: cap.error };
    }
    vfs = cap.vfs;
    tempUsed = !!cap.temp;
    handedOff = true;
    var result = await runAnnotatorWithToken({
      imagePath: vfs,
      note: args && args.note ? String(args.note) : "",
      timeoutMs: timeoutMs,
      source: "ball"
    }, token); // 内部会按 token 清理并释放锁
    if (tempUsed) await deleteQuiet(vfs);
    if (!result.ok) {
      try { await fw.show(BALL_ID); } catch (e2) {}
      return result;
    }
    var delivery = await deliverToChat(result.savedPath, result.note || "", {
      turn: args && args.turn ? String(args.turn) : "execute"
    });
    try { await fw.show(BALL_ID); } catch (e3) {}
    if (!delivery.ok) {
      var reason = delivery.error || "发送未通过回执校验";
      try { await Tools.System.toast("屏幕批注：" + reason); } catch (e4) {}
      return {
        ok: false,
        delivered: false,
        error: "批注已保存，但未发送进当前对话：" + reason,
        savedPath: result.savedPath,
        note: result.note || "",
        delivery: delivery
      };
    }
    return {
      ok: true,
      delivered: true,
      savedPath: result.savedPath,
      note: result.note || "",
      delivery: delivery
    };
  } finally {
    if (tempUsed && vfs) await deleteQuiet(vfs);
    if (!handedOff) {
      try { await fw.show(BALL_ID); } catch (e5) {}
      await releaseSession(token);
    }
  }
}

exports.annotate_image = annotate_image;
exports.annotate_screen = annotate_screen;
exports.deliver_annotation = deliver_annotation;
exports.recent_annotations = recent_annotations;
exports.submit_annotation = submit_annotation;
exports.cancel_annotation = cancel_annotation;
exports.ball_quick = ball_quick;
exports.ball_reset = ball_reset;
