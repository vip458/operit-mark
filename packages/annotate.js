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
      "name": "get_current_session",
      "description": "读取当前批注会话（供批注界面加载底图，内部使用）。",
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
      "name": "log_event",
      "description": "记录批注界面内部事件，用于排查问题（内部工具）。",
      "parameters": [
        { "name": "kind", "description": "事件类型", "type": "string", "required": true },
        { "name": "data", "description": "附加数据", "type": "string", "required": false },
        { "name": "error", "description": "错误信息", "type": "string", "required": false }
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

function mimeFromPath(p) {
  var s = String(p || "").toLowerCase();
  if (s.slice(-4) === ".png") return "image/png";
  if (s.slice(-5) === ".webp") return "image/webp";
  if (s.slice(-4) === ".gif") return "image/gif";
  return "image/jpeg";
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

async function log_event(args) {
  var p = configDir() + "/ui-log.json";
  var arr = [];
  try {
    var old = await readJson(p);
    if (Array.isArray(old)) arr = old;
  } catch (e0) {}
  arr.push({
    kind: args && args.kind ? String(args.kind) : "event",
    data: args && args.data !== undefined && args.data !== null ? String(args.data).slice(0, 2000) : null,
    error: args && args.error !== undefined && args.error !== null ? String(args.error).slice(0, 2000) : null,
    at: Date.now()
  });
  if (arr.length > 60) arr = arr.slice(arr.length - 60);
  try { await writeJson(p, arr); } catch (e) {}
  return { ok: true, count: arr.length };
}

async function get_current_session() {
  var s = await readJson(sessionPath());
  if (!s || !s.token || !s.imagePath) return { ok: false, error: "没有待批注的会话" };
  try {
    var bin = await Tools.Files.readBinary(s.imagePath);
    var b64 = bin && (bin.contentBase64 || (bin.data && bin.data.contentBase64));
    if (!b64) return { ok: false, error: "读取图片失败" };
    return {
      ok: true,
      token: s.token,
      imageBase64: String(b64),
      mime: mimeFromPath(s.imagePath),
      note: s.note || "",
      source: s.source || "image"
    };
  } catch (e) {
    return { ok: false, error: "读取图片失败：" + String(e && e.message ? e.message : e) };
  }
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

async function cancel_annotation(args) {
  var s = await readJson(sessionPath());
  if (!s || !s.token) return { ok: true, cancelled: true };
  try {
    await writeJson(resultPath(s.token), { ok: false, cancelled: true, error: "用户取消批注", at: Date.now() });
  } catch (e) {}
  try { await ToolPkg.ui.floatingWindows.close(WINDOW_ID); } catch (e2) {}
  return { ok: true, cancelled: true };
}

async function runAnnotator(opts) {
  var fw = ToolPkg.ui.floatingWindows;
  var timeoutMs = Math.max(5000, Math.min(600000, Number(opts.timeoutMs) || 180000));
  var token = makeToken();
  var session = {
    token: token,
    imagePath: opts.imagePath,
    note: opts.note || "",
    source: opts.source || "image",
    timeoutMs: timeoutMs,
    createdAt: Date.now()
  };
  try { await fw.close(WINDOW_ID); } catch (e0) {}
  await writeJson(sessionPath(), session);
  await deleteQuiet(resultPath(token));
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
    await deleteQuiet(sessionPath());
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
  try { await fw.close(WINDOW_ID); } catch (e2) {}
  await deleteQuiet(sessionPath());
  await deleteQuiet(rp);
  if (!result) {
    return { ok: false, error: "等待批注超时（" + timeoutMs + "ms）", timeout: true, opened: opened };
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
exports.get_current_session = get_current_session;
exports.submit_annotation = submit_annotation;
exports.cancel_annotation = cancel_annotation;
exports.log_event = log_event;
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

function findOperitTarget(page) {
  var fallback = null;
  function walk(n, clickableAncestor, depth) {
    if (!n || depth > 60) return false;
    var text = String(n.text || "");
    var all = (text + " " + String(n.contentDesc || "")).toLowerCase();
    if (all.indexOf("operit") >= 0) {
      var c = boundsCenter(clickableAncestor) || boundsCenter(n);
      if (c) {
        if (text.toLowerCase().indexOf("operit") >= 0) {
          fallback = c;
          return true;
        }
        if (!fallback) fallback = c;
      }
    }
    var next = n.isClickable ? n : clickableAncestor;
    var kids = n.children || [];
    for (var i = 0; i < kids.length; i++) {
      if (walk(kids[i], next, depth + 1)) return true;
    }
    return false;
  }
  var roots = pageNodes(page);
  for (var i = 0; i < roots.length; i++) {
    if (walk(roots[i], null, 0)) break;
  }
  return fallback;
}

async function deliverToComposer(savedPath, note) {
  var out = { shared: false, picked: false, appInFront: false, noteFilled: false, errors: [], tries: [] };
  try {
    out.share = await Tools.Files.share(savedPath, "屏幕批注");
    out.shared = true;
  } catch (e0) {
    out.errors.push("share:" + String(e0 && e0.message ? e0.message : e0));
    return out;
  }
  await Tools.System.sleep(220);
  var startedAt = Date.now();
  var attempts = 16;
  var swiped = false;
  for (var i = 0; i < attempts && !out.appInFront && Date.now() - startedAt < 7000; i++) {
    var page = null;
    try {
      page = await Tools.UI.getPageInfo();
    } catch (e1) {
      out.errors.push("page:" + String(e1 && e1.message ? e1.message : e1));
      await Tools.System.sleep(200);
      continue;
    }
    var pkg = page && page.packageName ? String(page.packageName) : "";
    if (out.tries.length < 20) out.tries.push(pkg || "?");
    if (pkg === "app.operit") {
      out.appInFront = true;
      break;
    }
    var target = findOperitTarget(page);
    if (target) {
      out.target = target;
      try {
        await Tools.UI.tap(target.x, target.y);
        out.picked = true;
        out.pickedBy = "tap";
      } catch (e2) {
        out.errors.push("tap:" + String(e2 && e2.message ? e2.message : e2));
        try {
          await Tools.UI.clickElement({ text: "Operit2", partialMatch: true });
          out.picked = true;
          out.pickedBy = "clickElement";
        } catch (e3) {
          out.errors.push("click:" + String(e3 && e3.message ? e3.message : e3));
        }
      }
      await Tools.System.sleep(550);
      continue;
    }
    if (!swiped && i >= 6) {
      swiped = true;
      try { await Tools.UI.swipe(600, 2250, 600, 1500, 280); } catch (e4) {}
      await Tools.System.sleep(250);
    }
    await Tools.System.sleep(i < 8 ? 180 : 320);
  }
  if (!out.appInFront) {
    try {
      var p2 = await Tools.UI.getPageInfo();
      if (p2 && String(p2.packageName || "") === "app.operit") out.appInFront = true;
    } catch (e5) {}
  }
  if (out.appInFront && note) {
    await Tools.System.sleep(400);
    try {
      await Tools.UI.clickElement({ className: "android.widget.EditText" });
      await Tools.System.sleep(350);
      out.setText = await Tools.UI.setText(note);
      out.noteFilled = true;
    } catch (e6) {
      out.errors.push("note:" + String(e6 && e6.message ? e6.message : e6));
    }
  }
  out.ok = out.shared && out.appInFront;
  return out;
}

async function ball_quick(args) {
  var fw = ToolPkg.ui.floatingWindows;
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
  return {
    ok: true,
    savedPath: result.savedPath,
    note: result.note || "",
    delivery: delivery
  };
}

exports.ball_quick = ball_quick;
