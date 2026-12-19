/*
METADATA
{
  "name": "ScreenAnnotate",
  "api_version": "2.0.1",
  "display_name": { "zh": "屏幕批注工具" },
  "description": "截屏或对已有图片进行圈画批注，并把带标注的截图和说明返回给 AI。",
  "author": ["Operit"],
  "category": "TOOLS",
  "tools": [
    {
      "name": "annotate_image",
      "description": "对一张已有图片（VFS 路径或 /sdcard/...、/storage/emulated/0/... 路径）打开全屏悬浮批注层：用户用画笔/矩形/箭头圈画并填写说明，点完成后返回带标注的 JPEG 路径、说明与媒体注册信息。会阻塞等待用户完成（默认最多 180 秒）。",
      "parameters": [
        { "name": "imagePath", "description": "要批注的图片路径", "type": "string", "required": true },
        { "name": "note", "description": "预填到说明输入框的文字", "type": "string", "required": false },
        { "name": "timeoutMs", "description": "等待用户完成的最长时间（毫秒），默认 180000", "type": "number", "required": false }
      ]
    },
    {
      "name": "annotate_screen",
      "description": "截取当前屏幕，然后在全屏悬浮层里批注并把结果作为带标注图片返回。可先显示一个提示小浮窗并等待 delayMs（默认 3000 毫秒）让用户切到要批注的界面；随后自动隐藏提示、截屏并打开批注层。会阻塞等待用户完成。",
      "parameters": [
        { "name": "delayMs", "description": "截屏前等待切屏的时间（毫秒，0-8000），默认 3000", "type": "number", "required": false },
        { "name": "note", "description": "预填到说明输入框的文字", "type": "string", "required": false },
        { "name": "timeoutMs", "description": "等待用户批注的最长时间（毫秒），默认 180000", "type": "number", "required": false }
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
      "description": "悬浮球快捷流程：隐藏悬浮球、截取当前屏幕、打开全屏悬浮批注层；用户点完成后把带标注图片经系统分享自动放进 Operit2 聊天输入框（附带说明文字，不自动发送），随后恢复悬浮球。",
      "parameters": [
        { "name": "note", "description": "预填到说明输入框的文字", "type": "string", "required": false },
        { "name": "timeoutMs", "description": "等待批注的最长时间（毫秒），默认 180000", "type": "number", "required": false }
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

function normalizeVfs(p) {
  if (!p) return p;
  var s = String(p).trim();
  if (s.indexOf("/virtual/") === 0) return s;
  if (s.indexOf("/storage/emulated/0/") === 0) return "/virtual/android/sdcard/" + s.slice("/storage/emulated/0/".length);
  if (s.indexOf("/sdcard/") === 0) return "/virtual/android/sdcard/" + s.slice("/sdcard/".length);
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
  var outPath = OUT_VFS + "/annotated-" + ts + "." + ext;
  try {
    await Tools.Files.mkdir(OUT_VFS, true);
    var wr = await Tools.Files.writeBinary(outPath, m[2]);
    var info = null;
    var media = null;
    var errors = [];
    try { info = await Tools.Files.info(outPath); } catch (e1) { errors.push("info:" + String(e1 && e1.message ? e1.message : e1)); }
    try { media = await Tools.Media.registerFromPath({ type: "image", path: outPath }); } catch (e2) { errors.push("media:" + String(e2 && e2.message ? e2.message : e2)); }
    var note = args.note !== undefined && args.note !== null ? String(args.note) : (s.note || "");
    var payload = {
      ok: true,
      savedPath: outPath,
      physicalPath: OUT_PHYS + "/annotated-" + ts + "." + ext,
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
    return { ok: false, error: String(e && e.message ? e.message : e) };
  }
}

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

async function runAnnotator(opts) {
  var fw = ToolPkg.ui.floatingWindows;
  var timeoutMs = Math.max(5000, Math.min(600000, Number(opts.timeoutMs) || 180000));
  var token = makeToken();
  // 单例会话：已有未过期会话（悬浮球或 AI 工具启动的）时直接拒绝，不覆盖也不关闭它的窗口。
  var gate = await acquireSession(token, timeoutMs);
  if (!gate.ok) {
    return { ok: false, busy: true, error: gate.error || "已有批注正在进行中，请先完成或取消后再试" };
  }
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
  // 此时没有活跃会话，残留的旧批注窗口可以安全关闭（首次创建会失败，忽略即可）。
  try { await fw.close(WINDOW_ID); } catch (e0) {}
  var opened = null;
  var openError = null;
  try {
    opened = await fw.open({
      id: WINDOW_ID,
      route: ROUTE_ANNOTATOR,
      fill: true,
      state: { token: token },
      options: { clickThrough: false, focusable: true }
    });
  } catch (e1) {
    openError = String(e1 && e1.message ? e1.message : e1);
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

async function captureScreen() {
  var shotPath = null;
  var captureError = null;
  try {
    var r = await toolCall("capture_screenshot", {});
    shotPath = parseShotPath(r);
  } catch (e3) {
    captureError = String(e3 && e3.message ? e3.message : e3);
  }
  var vfs = shotPath ? normalizeVfs(shotPath) : "";
  if (!vfs || !(await fileExists(vfs))) {
    try {
      await Tools.Files.mkdir(OUT_VFS, true);
      var fallbackVfs = OUT_VFS + "/_capture.png";
      var a = new Android();
      await a.deviceController.takeScreenshot(OUT_PHYS + "/_capture.png");
      await Tools.System.sleep(150);
      if (await fileExists(fallbackVfs)) {
        vfs = fallbackVfs;
        captureError = null;
      }
    } catch (e4) {
      captureError = (captureError ? captureError + " | " : "") + String(e4 && e4.message ? e4.message : e4);
    }
  }
  if (!vfs || !(await fileExists(vfs))) {
    return { ok: false, error: "截屏失败：" + (captureError || "未生成截图文件") };
  }
  return { ok: true, vfs: vfs, temp: vfs === OUT_VFS + "/_capture.png" };
}

async function annotate_screen(args) {
  var fw = ToolPkg.ui.floatingWindows;
  // 入口统一闸门：已有批注进行中时直接拒绝，不弹提示浮窗、不截屏，避免干扰正在进行的批注。
  if (await hasActiveSession()) {
    return { ok: false, busy: true, error: "已有批注正在进行中，请先完成或取消后再试" };
  }
  var delayRaw = args && args.delayMs !== undefined ? Number(args.delayMs) : 3000;
  var delay = isNaN(delayRaw) ? 3000 : Math.max(0, Math.min(8000, delayRaw));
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
  var cap = await captureScreen();
  if (!cap.ok) return { ok: false, error: cap.error };
  var vfs = cap.vfs;
  var result = await runAnnotator({
    imagePath: vfs,
    note: args && args.note ? String(args.note) : "",
    timeoutMs: args && args.timeoutMs ? Number(args.timeoutMs) : 180000,
    source: "screen"
  });
  if (cap.temp) await deleteQuiet(vfs);
  return result;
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

exports.annotate_image = annotate_image;
exports.annotate_screen = annotate_screen;
exports.recent_annotations = recent_annotations;
exports.submit_annotation = submit_annotation;
exports.cancel_annotation = cancel_annotation;
exports.ball_quick = ball_quick;

function parseBounds(raw) {
  if (!raw) return null;
  if (typeof raw === "string") {
    var m = /^\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]$/.exec(raw.trim());
    if (!m) return null;
    return { l: +m[1], t: +m[2], r: +m[3], b: +m[4] };
  }
  if (Array.isArray(raw)) {
    if (raw.length === 2 && Array.isArray(raw[0]) && Array.isArray(raw[1])) {
      return { l: raw[0][0], t: raw[0][1], r: raw[1][0], b: raw[1][1] };
    }
    if (raw.length === 4) {
      return { l: raw[0], t: raw[1], r: raw[2], b: raw[3] };
    }
    return null;
  }
  if (typeof raw === "object" && typeof raw.left === "number") {
    return { l: raw.left, t: raw.top, r: raw.right, b: raw.bottom };
  }
  return null;
}

function boundsCenter(node) {
  var p = parseBounds(node && node.bounds);
  if (!p) return null;
  if (typeof p.l !== "number" || typeof p.t !== "number" || typeof p.r !== "number" || typeof p.b !== "number") return null;
  if (p.r <= p.l || p.b <= p.t) return null;
  return { x: Math.round((p.l + p.r) / 2), y: Math.round((p.t + p.b) / 2) };
}

function pageNodes(page) {
  if (!page) return [];
  if (Array.isArray(page)) return page;
  if (Array.isArray(page.uiElements)) return page.uiElements;
  if (page.uiElements && typeof page.uiElements === "object") return [page.uiElements];
  if (page.root) return [page.root];
  return [];
}

function errText(e) {
  return String(e && e.message ? e.message : e);
}

function normLabel(s) {
  return String(s === undefined || s === null ? "" : s).replace(/[\s\u00a0\u3000]+/g, "").toLowerCase();
}

function describePage(page) {
  return String((page && page.packageName) || "") + "/" + String((page && page.activityName) || "");
}

async function getPageSafe() {
  try {
    return await Tools.UI.getPageInfo();
  } catch (e) {
    return null;
  }
}

// 仅当当前前台是系统分享选择器（解析器/选择器 Activity，且不是 Operit 自身）时才允许点选接收方。
function isShareChooser(page) {
  if (!page) return false;
  var pkg = String(page.packageName || "");
  var act = String(page.activityName || "");
  if (pkg === "app.operit") return false;
  if (pkg.toLowerCase().indexOf("intentresolver") >= 0) return true;
  if (pkg.toLowerCase().indexOf("android") >= 0 && /chooser|resolver/i.test(act)) return true;
  if (/chooser|resolver/i.test(act)) return true;
  return false;
}

// 只接受规范化后完全等于 "Operit2" 的条目文本/描述，不再用模糊包含匹配。
function findOperitExact(page) {
  var hit = null;
  function walk(n, clickableAnc, depth) {
    if (!n || depth > 80 || hit) return;
    var t = normLabel(n.text);
    var d = normLabel(n.contentDesc);
    if (t === "operit2" || d === "operit2") {
      var c = boundsCenter(clickableAnc) || boundsCenter(n);
      if (c) {
        hit = {
          x: c.x,
          y: c.y,
          label: String(n.text || n.contentDesc || "").trim(),
          row: clickableAnc ? String(clickableAnc.bounds || "") : String(n.bounds || "")
        };
        return;
      }
    }
    var next = n.isClickable ? n : clickableAnc;
    var kids = n.children || [];
    for (var i = 0; i < kids.length; i++) walk(kids[i], next, depth + 1);
  }
  var roots = pageNodes(page);
  for (var i = 0; i < roots.length; i++) walk(roots[i], null, 0);
  return hit;
}

// 在 Operit2 输入区里找可编辑输入框（取位置最靠下、尺寸合理的一个）。
function findComposerEdit(page) {
  var best = null;
  function walk(n, depth) {
    if (!n || depth > 90) return;
    var cls = String(n.className || "");
    var props = n.properties || {};
    var editable = props.editable === true || props.isEditable === true || props.Editable === true;
    var isEdit = cls.indexOf("EditText") >= 0 || editable;
    if (isEdit) {
      var b = parseBounds(n.bounds);
      if (b && (b.r - b.l) > 40 && (b.b - b.t) > 20) {
        if (!best || b.b > best.bounds.b) {
          best = {
            bounds: b,
            x: Math.round((b.l + b.r) / 2),
            y: Math.round((b.t + b.b) / 2),
            text: String(n.text || ""),
            cls: cls
          };
        }
      }
    }
    var kids = n.children || [];
    for (var i = 0; i < kids.length; i++) walk(kids[i], depth + 1);
  }
  var roots = pageNodes(page);
  for (var i = 0; i < roots.length; i++) walk(roots[i], 0);
  return best;
}

// 检查输入框上方（草稿附件区）是否出现本次投递的图片附件缩略图（按文件名精确核对，避免误判）。
function analyzeAttachment(page, baseName) {
  var res = { verified: false, signals: 0, nameMatched: false, expected: baseName || "", hints: [] };
  if (!page) return res;
  var ed = findComposerEdit(page);
  if (!ed) return res;
  var zoneTop = ed.bounds.t - 640;
  var zoneBottom = ed.bounds.t - 8;
  var want = String(baseName || "").toLowerCase();
  function walk(n, depth) {
    if (!n || depth > 90) return;
    var b = parseBounds(n.bounds);
    if (b) {
      var w = b.r - b.l;
      var h = b.b - b.t;
      if (w >= 48 && h >= 48 && w <= 520 && h <= 520 && b.b <= zoneBottom && b.t >= zoneTop) {
        var cls = String(n.className || "");
        var rid = String(n.resourceId || "").toLowerCase();
        var cd = String(n.contentDesc || "");
        var tx = String(n.text || "");
        var isImg = /imageview/i.test(cls) || (n.properties && String(n.properties.role || "").toLowerCase() === "image");
        var hint = /attach|thumbnail|缩略|附件|移除|remove/i.test(rid + " " + cd + " " + cls);
        if (isImg || hint) {
          res.signals++;
          if (want && ((cd.toLowerCase().indexOf(want) >= 0) || (tx.toLowerCase().indexOf(want) >= 0))) res.nameMatched = true;
          if (res.hints.length < 6) res.hints.push({ cls: cls.slice(0, 40), rid: rid.slice(0, 40), cd: cd.slice(0, 40), bounds: String(n.bounds || "") });
        }
      }
    }
    var kids = n.children || [];
    for (var i = 0; i < kids.length; i++) walk(kids[i], depth + 1);
  }
  var roots = pageNodes(page);
  for (var i = 0; i < roots.length; i++) walk(roots[i], 0);
  res.verified = want ? res.nameMatched : res.signals > 0;
  return res;
}

async function waitForApp(pkg, timeoutMs) {
  var started = Date.now();
  while (Date.now() - started < timeoutMs) {
    var p = await getPageSafe();
    if (p && String(p.packageName || "") === pkg) return true;
    await Tools.System.sleep(200);
  }
  return false;
}

async function waitNoteText(note, timeoutMs) {
  var started = Date.now();
  var last = null;
  while (Date.now() - started < timeoutMs) {
    var p = await getPageSafe();
    if (p) {
      last = p;
      var ed = findComposerEdit(p);
      if (ed && String(ed.text || "").indexOf(note) >= 0) return { page: p, edit: ed, matched: true };
    }
    await Tools.System.sleep(200);
  }
  var edLast = last ? findComposerEdit(last) : null;
  return { page: last, edit: edLast, matched: false };
}

async function deliverToComposer(savedPath, note) {
  var baseName = String(savedPath || "").split("/").pop();
  var out = {
    ok: false,
    shared: false,
    chooserVerified: false,
    picked: false,
    pickedVerified: false,
    appInFront: false,
    attachment: { verified: false, signals: 0, nameMatched: false, expected: baseName, hints: [] },
    note: { requested: !!note, preservedDraft: false, filled: false, verified: false },
    errors: [],
    traces: []
  };
  try {
    out.share = await Tools.Files.share(savedPath, "屏幕批注");
    out.shared = true;
  } catch (e0) {
    out.errors.push("share:" + errText(e0));
    return out;
  }
  await Tools.System.sleep(220);
  var startedAt = Date.now();
  var pickTries = 0;
  var swiped = false;
  var offTargetSince = 0;
  while (Date.now() - startedAt < 9000 && !out.appInFront) {
    var page = await getPageSafe();
    if (!page) { await Tools.System.sleep(200); continue; }
    if (out.traces.length < 24) out.traces.push(describePage(page));
    var pkg = String(page.packageName || "");
    if (pkg === "app.operit") { out.appInFront = true; break; }
    if (isShareChooser(page)) {
      out.chooserVerified = true;
      offTargetSince = 0;
      if (pickTries < 2) {
        var cand = findOperitExact(page);
        if (cand) {
          pickTries++;
          out.target = { x: cand.x, y: cand.y, label: cand.label, row: cand.row, page: describePage(page) };
          try {
            await Tools.UI.tap(cand.x, cand.y);
            out.picked = true;
          } catch (e2) {
            out.errors.push("tap:" + errText(e2));
          }
          if (await waitForApp("app.operit", 2800)) {
            out.pickedVerified = true;
            out.appInFront = true;
            break;
          }
          out.errors.push("pick_not_verified");
          await Tools.System.sleep(250);
          continue;
        }
      }
      if (!swiped && Date.now() - startedAt > 1500) {
        swiped = true;
        try { await Tools.UI.swipe(600, 2250, 600, 1500, 280); } catch (e4) {}
        await Tools.System.sleep(250);
      }
      await Tools.System.sleep(180);
      continue;
    }
    // 既不是系统分享选择器也不是 Operit2：不再盲点任何条目，持续一段时间后判失败。
    if (!offTargetSince) offTargetSince = Date.now();
    if (Date.now() - offTargetSince > 1500) {
      out.errors.push("unexpected_foreground:" + describePage(page));
      break;
    }
    await Tools.System.sleep(200);
  }
  if (!out.chooserVerified && !out.appInFront) out.errors.push("chooser_not_detected");
  if (out.appInFront) {
    await Tools.System.sleep(520);
    var page2 = await getPageSafe();
    out.attachment = analyzeAttachment(page2, baseName);
    if (note) {
      var ed = findComposerEdit(page2);
      if (!ed) {
        out.errors.push("edit_text_not_found");
      } else {
        var orig = String(ed.text || "");
        out.note.preservedDraft = orig.length > 0;
        out.note.originalLength = orig.length;
        var combined = orig ? (orig.replace(/\s+$/, "") + "\n" + note) : note;
        try {
          await Tools.UI.tap(ed.x, ed.y);
          await Tools.System.sleep(320);
          out.setTextResult = await Tools.UI.setText(combined);
          var waited = await waitNoteText(note, 1800);
          out.note.filled = true;
          out.note.verified = !!waited.matched;
          out.note.finalLength = waited.edit ? String(waited.edit.text || "").length : 0;
          if (!out.note.verified) out.errors.push("note_not_verified");
        } catch (e6) {
          out.errors.push("note:" + errText(e6));
        }
      }
    }
  }
  // 只有确认「选择器里点中了 Operit2 → 进入 Operit2 → 附件与说明都确认落进草稿」才算交付成功。
  out.ok = !!(out.shared && out.chooserVerified && out.appInFront && out.attachment.verified && (!note || out.note.verified));
  if (!out.ok && !out.errors.length) out.errors.push("delivery_unverified");
  return out;
}

function deliverySummary(d) {
  if (!d) return "未投递";
  if (d.ok) return "已放入 Operit2 输入框";
  if (!d.shared) return "调起分享失败";
  if (!d.chooserVerified) return "未检测到系统分享选择器";
  if (!d.appInFront) return "未确认进入 Operit2";
  if (!d.attachment.verified) return "未确认图片已进入输入框";
  if (d.note && d.note.requested && !d.note.verified) return "说明文字未确认写入";
  return "投递未通过校验";
}

async function ball_quick(args) {
  var fw = ToolPkg.ui.floatingWindows;
  // 入口统一闸门：已有批注进行中时直接拒绝，不隐藏悬浮球、不截屏。
  if (await hasActiveSession()) {
    return { ok: false, busy: true, error: "已有批注正在进行中，请先完成或取消后再试" };
  }
  try { await fw.hide(BALL_ID); } catch (e0) {}
  await Tools.System.sleep(220);
  var cap = await captureScreen();
  if (!cap.ok) {
    try { await fw.show(BALL_ID); } catch (e1) {}
    return { ok: false, error: cap.error };
  }
  var result = await runAnnotator({
    imagePath: cap.vfs,
    note: args && args.note ? String(args.note) : "",
    timeoutMs: args && args.timeoutMs ? Number(args.timeoutMs) : 180000,
    source: "ball"
  });
  if (cap.temp) await deleteQuiet(cap.vfs);
  if (!result.ok) {
    try { await fw.show(BALL_ID); } catch (e2) {}
    return result;
  }
  var delivery = await deliverToComposer(result.savedPath, result.note || "");
  try { await fw.show(BALL_ID); } catch (e3) {}
  if (!delivery.ok) {
    var reason = deliverySummary(delivery);
    try { await Tools.System.toast("屏幕批注：" + reason + "，请手动发送"); } catch (e4) {}
    return {
      ok: false,
      delivered: false,
      error: "截屏批注已保存，但未确认进入 Operit2 输入框：" + reason,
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
}

exports.ball_quick = ball_quick;
