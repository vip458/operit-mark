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
      "description": "对一张已有图片（VFS 路径或 /sdcard/...、/storage/emulated/0/... 路径）打开全屏悬浮批注层：用户用画笔/矩形/箭头圈画并填写说明，点完成后返回带标注的 JPEG 路径、说明与媒体注册信息。只保存不发送；要发送请再调用 deliver_annotation。会阻塞等待用户完成：timeoutMs 为无操作超时（默认 180 秒，有操作自动续期，单场最长 10 分钟）；异常关闭/超时会保留草稿并写入历史，可用 resume_annotation 继续。",
      "parameters": [
        { "name": "imagePath", "description": "要批注的图片路径", "type": "string", "required": true },
        { "name": "note", "description": "预填到说明输入框的文字", "type": "string", "required": false },
        { "name": "timeoutMs", "description": "无操作超时（毫秒），默认 180000；有操作会自动续期", "type": "number", "required": false }
      ]
    },
    {
      "name": "annotate_screen",
      "description": "截取当前屏幕，然后在全屏悬浮层里批注并返回带标注图片。可先显示一个提示小浮窗并等待 delayMs（默认 3000 毫秒）让用户切到要批注的界面；随后自动隐藏提示、截屏并打开批注层。批注层里可继续截图追加多张（宫格管理、可标注序号 ①②…），完成后整组图片按顺序返回。只保存不发送；要发送请再调用 deliver_annotation。会阻塞等待用户完成：timeoutMs 为无操作超时（默认 180 秒，有操作自动续期，单场最长 10 分钟）。",
      "parameters": [
        { "name": "delayMs", "description": "截屏前等待切屏的时间（毫秒，0-8000），默认 3000", "type": "number", "required": false },
        { "name": "note", "description": "预填到说明输入框的文字", "type": "string", "required": false },
        { "name": "timeoutMs", "description": "无操作超时（毫秒），默认 180000；有操作会自动续期", "type": "number", "required": false }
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
      "description": "列出最近保存的带标注图片与批注操作历史（含进行中/完成/取消/中断/超时等状态、说明原文、是否可继续）。",
      "parameters": [
        { "name": "limit", "description": "最多返回的图片条数，默认 5", "type": "number", "required": false }
      ]
    },
    {
      "name": "ball_reset",
      "description": "重建常驻悬浮球窗口（悬浮球被系统/宿主收走，或插件更新后旧窗口失效看不到球时用来恢复）。",
      "parameters": []
    },
    {
      "name": "submit_annotation",
      "description": "保存批注界面导出的带标注图片并登记结果（供批注界面调用）。多图会话时每张图各调一次（带 shotId，不写最终结果）；最后一次传 finalize=true 把已保存的各张按会话顺序组装成整组结果。",
      "parameters": [
        { "name": "token", "description": "会话 token", "type": "string", "required": true },
        { "name": "shotId", "description": "截图 id（多图会话里的 s0、s1…；单图可省略）", "type": "string", "required": false },
        { "name": "dataURL", "description": "data:image/...;base64,... 格式的标注图（finalize 时可不传）", "type": "string", "required": false },
        { "name": "finalize", "description": "true 时把已保存的各张图按会话顺序组装成整组最终结果", "type": "boolean", "required": false },
        { "name": "note", "description": "用户填写的说明", "type": "string", "required": false },
        { "name": "width", "description": "图片宽度", "type": "number", "required": false },
        { "name": "height", "description": "图片高度", "type": "number", "required": false },
        { "name": "shapes", "description": "标注数量", "type": "number", "required": false },
        { "name": "shapesData", "description": "标注形状 JSON（供历史与继续批注恢复）", "type": "string", "required": false }
      ]
    },
    {
      "name": "remove_shot",
      "description": "从当前批注会话中移除一张截图（供宫格瓦片右上角 × 调用），至少保留 1 张；移除后不会在继续截图/重拉会话时再出现。",
      "parameters": [
        { "name": "token", "description": "会话 token", "type": "string", "required": true },
        { "name": "shotId", "description": "要移除的截图 id（如 s1）", "type": "string", "required": true }
      ]
    },
    {
      "name": "collapse_annotation",
      "description": "把进行中的批注层收起等待「再截一张」：记下已收起状态、隐藏批注层并亮出悬浮球（不关闭批注会话）。用户切到要截的界面后点悬浮球，即自动追加一张新截图并回到宫格列表（供批注界面「继续截图」按钮调用）。",
      "parameters": [
        { "name": "token", "description": "会话 token", "type": "string", "required": true }
      ]
    },
    {
      "name": "add_shot",
      "description": "批注会话进行中追加一张新截图：合并当前草稿、隐藏批注层和悬浮球后截取当前屏幕、把新图追加到会话末尾并重新显示批注层（落在宫格列表）。通常由收起批注层后点悬浮球自动触发，也可直接调用。",
      "parameters": [
        { "name": "token", "description": "会话 token", "type": "string", "required": true }
      ]
    },
    {
      "name": "save_draft",
      "description": "保存批注界面当前的说明与画布草稿（供批注界面节流回传，中断后可恢复）。多图会话时传 shots（每张的 shapes）。",
      "parameters": [
        { "name": "token", "description": "会话 token", "type": "string", "required": true },
        { "name": "note", "description": "当前说明文字（整组共用）", "type": "string", "required": false },
        { "name": "shots", "description": "多图草稿：JSON 数组字符串 [{id, shapes}]", "type": "string", "required": false },
        { "name": "shapes", "description": "单图草稿：当前形状 JSON 字符串（兼容旧调用）", "type": "string", "required": false }
      ]
    },
    {
      "name": "resume_annotation",
      "description": "从批注历史里恢复一场未完成（中断/取消/超时）的批注：用保留的底图重新打开批注层，还原整组截图、说明文字与已画的形状/序号。不传 id 时取最近一条未完成的记录。",
      "parameters": [
        { "name": "id", "description": "历史记录 id（即原会话 token）；不传则取最近一条未完成记录", "type": "string", "required": false },
        { "name": "timeoutMs", "description": "等待批注的最长时间（毫秒），默认 180000", "type": "number", "required": false }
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
      "description": "悬浮球快捷流程：隐藏悬浮球、截取当前屏幕、打开全屏悬浮批注层；批注层里可继续截图追加多张（宫格 + 序号；点「继续截图」会收起批注层亮出悬浮球，切到新界面后点悬浮球即追加一张并回到宫格），用户点完成后，把整组带标注图片按顺序连同说明通过宿主 Chat API 直接发送到当前对话（默认触发 AI 回复，turn 传 \"record\" 只记录不触发），并校验真实回执；随后恢复悬浮球。批注期间按无操作超时（而非总时长）关闭，有操作会持续续期。",
      "parameters": [
        { "name": "note", "description": "预填到说明输入框的文字", "type": "string", "required": false },
        { "name": "timeoutMs", "description": "无操作超时（毫秒），默认 180000；有操作会自动续期", "type": "number", "required": false },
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

function historyPath() {
  return configDir() + "/history.json";
}

function draftPath(token) {
  return configDir() + "/draft-" + String(token) + ".json";
}

// 保留每场批注的底图副本，供中断后从历史里继续批注。
function basePathFor(token, srcPath) {
  var lower = String(srcPath || "").toLowerCase();
  var ext = lower.slice(-4) === ".png" ? ".png" : lower.slice(-5) === ".webp" ? ".webp" : lower.slice(-4) === ".gif" ? ".gif" : ".jpg";
  return OUT_VFS + "/base-" + String(token) + ext;
}

// 多图会话：每张截图各留一份底图副本 base-<token>-<shotId>.<ext>。
function basePathForShot(token, shotId, srcPath) {
  var lower = String(srcPath || "").toLowerCase();
  var ext = lower.slice(-4) === ".png" ? ".png" : lower.slice(-5) === ".webp" ? ".webp" : lower.slice(-4) === ".gif" ? ".gif" : ".jpg";
  return OUT_VFS + "/base-" + String(token) + "-" + String(shotId) + ext;
}

// 多图提交时先逐张登记（未定稿），最后 finalize 组装整组结果。
function partsPath(token) {
  return configDir() + "/result-" + String(token) + ".parts.json";
}

// 兼容旧会话文件（单图：imagePath + shapes）与新会话（shots 数组）。
function sessionShots(s) {
  if (!s) return [];
  if (Array.isArray(s.shots) && s.shots.length) return s.shots;
  if (s.imagePath) return [{ id: "s0", imagePath: s.imagePath, shapes: Array.isArray(s.shapes) ? s.shapes : [] }];
  return [];
}

function timeMs(v) {
  var n = Number(v) || 0;
  return n > 0 && n < 10000000000 ? n * 1000 : n;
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

// ———————————— 批注历史（供最近记录与中断恢复） ————————————

var HISTORY_MAX = 30;
// 同一运行时内：最近一次草稿回传（说明/形状有变化或输入法输入）的会话与时间。
var lastDraftToken = "";
var lastDraftAt = 0;
// 内部操作（追加截图的关窗→截屏→重开）期间暂停“窗口消失即中断”的看门狗，避免误判。
var suspendWatchUntil = 0;
// 已“收起”等待再截图的会话 token：收起期间不计空闲超时、不触发窗口消失看门狗。
var pausedToken = "";

async function readHistory() {
  var arr = await readJson(historyPath());
  return Array.isArray(arr) ? arr : [];
}

async function writeHistory(arr) {
  var out = arr.slice(-HISTORY_MAX);
  // 超出上限的旧条目，连同它保留的底图副本一起清理。
  while (arr.length > HISTORY_MAX) {
    var dropped = arr.shift();
    if (!dropped) continue;
    if (dropped.imagePath && String(dropped.imagePath).indexOf("/base-") >= 0) {
      await deleteQuiet(String(dropped.imagePath));
    }
    if (Array.isArray(dropped.shots)) {
      for (var di = 0; di < dropped.shots.length; di++) {
        var sp = dropped.shots[di] && dropped.shots[di].imagePath;
        if (sp && String(sp).indexOf("/base-") >= 0) await deleteQuiet(String(sp));
      }
    }
  }
  try { await writeJson(historyPath(), out); } catch (e) {}
}

async function upsertHistory(entry) {
  if (!entry || !entry.id) return;
  var arr = await readHistory();
  var merged = [];
  var found = false;
  for (var i = 0; i < arr.length; i++) {
    if (arr[i] && String(arr[i].id) === String(entry.id)) {
      var next = {};
      for (var k in arr[i]) next[k] = arr[i][k];
      for (var k2 in entry) next[k2] = entry[k2];
      merged.push(next);
      found = true;
    } else if (arr[i]) {
      merged.push(arr[i]);
    }
  }
  if (!found) merged.push(entry);
  await writeHistory(merged);
}

async function patchHistory(id, patch) {
  if (!id || !patch) return;
  var arr = await readHistory();
  for (var i = arr.length - 1; i >= 0; i--) {
    if (arr[i] && String(arr[i].id) === String(id)) {
      for (var k in patch) arr[i][k] = patch[k];
      break;
    }
  }
  await writeHistory(arr);
}

function parseShapesArg(v) {
  if (Array.isArray(v)) return v;
  if (typeof v === "string" && v) {
    try { var p = JSON.parse(v); return Array.isArray(p) ? p : []; } catch (e) { return []; }
  }
  return [];
}

function parseShotsArg(v) {
  var arr = v;
  if (typeof v === "string" && v) {
    try { arr = JSON.parse(v); } catch (e) { arr = null; }
  }
  if (!Array.isArray(arr)) return [];
  var out = [];
  for (var i = 0; i < arr.length; i++) {
    var it = arr[i];
    if (!it || !it.id) continue;
    out.push({ id: String(it.id), shapes: parseShapesArg(it.shapes) });
  }
  return out;
}

// 把页面回传的草稿（每张 shapes + 共用说明）合并进会话结构（内存里，不落盘）。
function mergeDraftIntoSession(s, draft) {
  if (!s) return s;
  var shots = sessionShots(s);
  s.shots = shots;
  if (!draft) return s;
  if (draft.note !== undefined && draft.note !== null) s.note = String(draft.note);
  var dShots = Array.isArray(draft.shots) ? draft.shots : [];
  for (var i = 0; i < dShots.length; i++) {
    var ds = dShots[i];
    if (!ds || !ds.id) continue;
    for (var j = 0; j < shots.length; j++) {
      if (String(shots[j].id) === String(ds.id)) {
        shots[j].shapes = parseShapesArg(ds.shapes);
        break;
      }
    }
  }
  if (!dShots.length && draft.shapes && shots.length) {
    shots[0].shapes = parseShapesArg(draft.shapes);
  }
  // 草稿里的图片顺序同步回会话（宫格拖动排序后会立即回传）；草稿没提到的图（如刚追加的新图）排在末尾，不会丢。
  if (dShots.length) {
    var ordered = [];
    var usedId = {};
    for (var oi = 0; oi < dShots.length; oi++) {
      var oid = dShots[oi] && dShots[oi].id ? String(dShots[oi].id) : "";
      if (!oid || usedId[oid]) continue;
      for (var sj = 0; sj < shots.length; sj++) {
        if (String(shots[sj].id) === oid) { ordered.push(shots[sj]); usedId[oid] = true; break; }
      }
    }
    for (var sk = 0; sk < shots.length; sk++) {
      if (!usedId[String(shots[sk].id)]) ordered.push(shots[sk]);
    }
    if (ordered.length === shots.length) {
      shots.length = 0;
      for (var sl = 0; sl < ordered.length; sl++) shots.push(ordered[sl]);
    }
  }
  return s;
}

// 历史/中断状态用：把会话里的截图（底图 + 形状）和草稿合并成 [{id, imagePath, sourcePath, shapes}]。
function draftShotStates(s, draft) {
  var shots = sessionShots(s);
  var out = [];
  var map = {};
  if (draft) {
    var ds = Array.isArray(draft.shots) ? draft.shots : [];
    for (var i = 0; i < ds.length; i++) {
      if (ds[i] && ds[i].id) map[String(ds[i].id)] = parseShapesArg(ds[i].shapes);
    }
    if (!ds.length && draft.shapes && shots.length) map[String(shots[0].id || "s0")] = parseShapesArg(draft.shapes);
  }
  for (var j = 0; j < shots.length; j++) {
    var sh = shots[j];
    var sid = String(sh.id || ("s" + j));
    var shapes = map[sid] !== undefined ? map[sid] : (Array.isArray(sh.shapes) ? sh.shapes : []);
    out.push({ id: sid, imagePath: sh.imagePath, sourcePath: sh.sourcePath || sh.imagePath, shapes: shapes });
  }
  return out;
}

async function save_draft(args) {
  var s = await readJson(sessionPath());
  if (!s || !s.token) return { ok: false, error: "会话不存在" };
  if (!args || String(args.token || "") !== String(s.token)) return { ok: false, error: "会话 token 不匹配" };
  var note = args.note !== undefined && args.note !== null ? String(args.note).slice(0, 2000) : "";
  var shapes = parseShapesArg(args.shapes);
  var shots = parseShotsArg(args.shots);
  try {
    await writeJson(draftPath(s.token), { token: s.token, note: note, shapes: shapes, shots: shots, at: Date.now() });
  } catch (e) {
    return { ok: false, error: errText(e) };
  }
  // 记录本场会话最近一次用户操作时间，供等待循环判断“无操作超时”。
  lastDraftToken = String(s.token);
  lastDraftAt = Date.now();
  return { ok: true, chars: note.length, shapes: shapes.length, shots: shots.length };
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
  var shotId = args.shotId !== undefined && args.shotId !== null ? String(args.shotId) : "";
  var dataUrl = args.dataURL ? String(args.dataURL) : "";
  try {
    if (dataUrl) {
      var m = /^data:([^;]+);base64,(.*)$/.exec(dataUrl);
      if (!m) return { ok: false, error: "无效的图片数据", len: dataUrl.length };
      var mime = m[1];
      var ext = mime.indexOf("png") >= 0 ? "png" : "jpg";
      var ts = Date.now();
      var fileName = "annotated-" + ts + "." + ext;
      var outPath = OUT_VFS + "/" + fileName;
      await Tools.Files.mkdir(OUT_VFS, true);
      var guard = 0;
      while (await fileExists(outPath) && guard < 30) {
        ts++;
        fileName = "annotated-" + ts + "." + ext;
        outPath = OUT_VFS + "/" + fileName;
        guard++;
      }
      var wr = await Tools.Files.writeBinary(outPath, m[2]);
      var info = null;
      var media = null;
      var errors = [];
      try { info = await Tools.Files.info(outPath); } catch (e1) { errors.push("info:" + errText(e1)); }
      try { media = await Tools.Media.registerFromPath({ type: "image", path: outPath }); } catch (e2) { errors.push("media:" + errText(e2)); }
      var shapesData = [];
      if (args.shapesData) {
        try {
          var parsedShapes = typeof args.shapesData === "string" ? JSON.parse(args.shapesData) : args.shapesData;
          if (Array.isArray(parsedShapes)) shapesData = parsedShapes;
        } catch (eShapes) {}
      }
      var list0 = sessionShots(s);
      var srcShot = null;
      for (var i0 = 0; i0 < list0.length; i0++) {
        if (String(list0[i0].id) === shotId) { srcShot = list0[i0]; break; }
      }
      if (!srcShot && list0.length === 1) srcShot = list0[0];
      var entry = {
        shotId: shotId || (srcShot ? String(srcShot.id) : "s0"),
        savedPath: outPath,
        physicalPath: physicalOf(outPath),
        fileName: fileName,
        fileSize: sizeOfInfo(info),
        mime: mime,
        width: Number(args.width) || 0,
        height: Number(args.height) || 0,
        shapes: Number(args.shapes) || shapesData.length,
        shapesData: shapesData,
        sourcePath: srcShot ? (srcShot.sourcePath || srcShot.imagePath) : (s.imagePath || null),
        info: info,
        media: media,
        errors: errors,
        at: ts
      };
      // 逐张登记到 parts 文件（按 shotId 覆盖，同一张重试不会重复）。
      var parts = await readJson(partsPath(s.token));
      if (!parts || !Array.isArray(parts.shots)) parts = { token: s.token, note: s.note || "", shots: [] };
      var replaced = false;
      for (var pj = 0; pj < parts.shots.length; pj++) {
        if (parts.shots[pj] && String(parts.shots[pj].shotId) === String(entry.shotId)) {
          parts.shots[pj] = entry;
          replaced = true;
          break;
        }
      }
      if (!replaced) parts.shots.push(entry);
      if (args.note !== undefined && args.note !== null) parts.note = String(args.note);
      await writeJson(partsPath(s.token), parts);
      if (!args.finalize) {
        return { ok: true, partial: true, shotId: entry.shotId, savedPath: outPath, media: media, info: info, write: wr, errors: errors };
      }
    }
    if (!args.finalize) return { ok: false, error: "缺少图片数据" };
    // 把页面最新草稿（形状 + 宫格顺序）并入会话，再按会话顺序整组组装。
    try {
      var draftFinal = await readJson(draftPath(s.token));
      mergeDraftIntoSession(s, draftFinal);
      if (draftFinal && draftFinal.note !== undefined && draftFinal.note !== null && (args.note === undefined || args.note === null)) {
        args.note = String(draftFinal.note);
      }
    } catch (eDf) {}
    var parts2 = await readJson(partsPath(s.token));
    var saved = parts2 && Array.isArray(parts2.shots) ? parts2.shots : [];
    if (!saved.length) return { ok: false, error: "没有已保存的批注图片" };
    // 按会话里的图片顺序组装整组结果。
    var shotsNow = sessionShots(s);
    var order = {};
    for (var oi = 0; oi < shotsNow.length; oi++) order[String(shotsNow[oi].id)] = oi;
    saved.sort(function (a, b) {
      var ao = order[String(a.shotId)];
      var bo = order[String(b.shotId)];
      if (ao === undefined) ao = 999;
      if (bo === undefined) bo = 999;
      return ao - bo;
    });
    var first = saved[0];
    var totalShapes = 0;
    for (var si = 0; si < saved.length; si++) totalShapes += Number(saved[si].shapes) || 0;
    var note = args.note !== undefined && args.note !== null
      ? String(args.note)
      : (parts2 && parts2.note !== undefined && parts2.note !== null ? String(parts2.note) : (s.note || ""));
    var payload = {
      ok: true,
      shots: saved,
      savedPath: first.savedPath,
      physicalPath: first.physicalPath,
      fileName: first.fileName,
      fileSize: first.fileSize || 0,
      mime: first.mime,
      note: note,
      width: first.width || 0,
      height: first.height || 0,
      shapes: totalShapes,
      shapesData: first.shapesData || [],
      sourcePath: first.sourcePath || (shotsNow[0] ? shotsNow[0].imagePath : null),
      source: s.source || "image",
      errors: first.errors || [],
      at: Date.now()
    };
    await writeJson(resultPath(s.token), payload);
    await deleteQuiet(partsPath(s.token));
    return { ok: true, finalized: true, shots: saved.length, savedPaths: saved.map(function (x) { return x.savedPath; }), savedPath: first.savedPath };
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

// 批注会话的硬上限：允许用户“有操作就一直续”，但单场最长 10 分钟（与宿主会话锁上限一致）。
function sessionHardMs(timeoutMs) {
  var base = Math.max(5000, Math.min(600000, Number(timeoutMs) || 180000));
  return Math.min(600000, base + 300000);
}

// 会话是否仍在有效期内（有效期按硬上限 + 5 秒宽限，避免长时间编辑时被误判过期）。
function sessionIsActive(s) {
  if (!s || !s.token) return false;
  var age = Date.now() - Number(s.createdAt || 0);
  if (age < 0) return true;
  return age < sessionHardMs(sessionTimeoutMs(s)) + 5000;
}

async function cancel_annotation(args) {
  var s = await readJson(sessionPath());
  if (!s || !s.token) {
    // 没有会话文件时：若当前也没有其它批注持有锁，就把残留的批注窗关掉，避免用户点取消毫无反应。
    var probe = await ipcSessionLock("probe");
    if (!probe || !probe.busy) {
      try { await ToolPkg.ui.floatingWindows.close(WINDOW_ID); } catch (eClose) {}
    }
    return { ok: true, cancelled: true, stale: true };
  }
  var tok = args && args.token !== undefined && args.token !== null ? String(args.token) : "";
  if (!tok || tok !== String(s.token)) {
    return { ok: false, error: "会话 token 不匹配，已忽略取消请求" };
  }
  if (pausedToken === String(s.token)) pausedToken = "";
  var st = await readJson(sessionPath());
  if (st && st.token && st.paused) {
    st.paused = false;
    try { await writeJson(sessionPath(), st); } catch (eP) {}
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
  if (pausedToken === String(token)) pausedToken = "";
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
  var source = opts.source || "image";
  var allowAdd = opts.allowAdd !== undefined ? !!opts.allowAdd : (source === "ball" || source === "screen");
  var timeoutReason = "";
  var started = Date.now();
  var rawShots = Array.isArray(opts.shots) && opts.shots.length ? opts.shots : [{ id: "s0", imagePath: opts.imagePath, shapes: Array.isArray(opts.shapes) ? opts.shapes : [] }];
  var sessionShotsArr = [];
  var histShots = [];
  for (var si = 0; si < rawShots.length; si++) {
    var rs = rawShots[si] || {};
    var src = rs.imagePath || opts.imagePath;
    var sid = rs.id ? String(rs.id) : ("s" + si);
    var shapes0 = Array.isArray(rs.shapes) ? rs.shapes : [];
    var base = basePathForShot(token, sid, src);
    var baseOk = false;
    try {
      await deleteQuiet(base);
      try { await Tools.Files.copy(src, base, false); } catch (eCopy) {}
      baseOk = await fileExists(base);
    } catch (eBase) {}
    sessionShotsArr.push({ id: sid, sourcePath: src, imagePath: baseOk ? base : src, shapes: shapes0 });
    histShots.push({ id: sid, imagePath: baseOk ? base : src, sourcePath: src, shapes: shapes0 });
  }
  var session = {
    token: token,
    source: source,
    allowAdd: allowAdd,
    note: opts.note || "",
    shots: sessionShotsArr,
    focusShotId: opts.focusShotId || null,
    timeoutMs: timeoutMs,
    idleMs: timeoutMs,
    hardMs: sessionHardMs(timeoutMs),
    createdAt: Date.now()
  };
  await writeJson(sessionPath(), session);
  await deleteQuiet(resultPath(token));
  await deleteQuiet(partsPath(token));
  await deleteQuiet(draftPath(token));
  // 回读确认会话文件仍属于本次 token，防止并行调用互相覆盖。
  var written = await readJson(sessionPath());
  if (!written || String(written.token) !== String(token)) {
    await releaseSession(token);
    return { ok: false, busy: true, error: "批注会话被其它调用抢占，已中止" };
  }
  var historyId = token;
  await upsertHistory({
    id: historyId,
    at: Date.now(),
    updatedAt: Date.now(),
    status: "running",
    source: session.source,
    note: session.note || "",
    shapes: histShots[0] ? histShots[0].shapes : [],
    shapesCount: histShots[0] ? histShots[0].shapes.length : 0,
    imagePath: histShots[0] ? histShots[0].imagePath : null,
    sourcePath: histShots[0] ? histShots[0].sourcePath : null,
    shots: histShots,
    shotsCount: histShots.length,
    timeoutMs: timeoutMs,
    resumedFrom: opts.resumedFrom || null
  });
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
    await upsertHistory({ id: historyId, updatedAt: Date.now(), status: "failed", error: "打开批注悬浮层失败：" + openError });
    return { ok: false, error: "打开批注悬浮层失败：" + openError, historyId: historyId };
  }
  var hardCapMs = sessionHardMs(timeoutMs);
  var lastActiveAt = started;
  var rp = resultPath(token);
  var result = null;
  var windowGone = false;
  var sawWindow = false;
  var lastProbe = 0;
  suspendWatchUntil = 0;
  while (true) {
    var nowMs = Date.now();
    // 有操作（草稿回传 / 追加截图）就续期；空闲超过 timeoutMs 才按超时关闭。
    // “收起等待再截图”期间（pausedToken === token）不计空闲超时，硬上限仍生效。
    if (lastDraftToken === token && lastDraftAt > lastActiveAt) lastActiveAt = lastDraftAt;
    var isPaused = (pausedToken === token);
    if (nowMs - started >= hardCapMs) { timeoutReason = "hard"; break; }
    if (!isPaused && nowMs - lastActiveAt >= timeoutMs) { timeoutReason = "idle"; break; }
    if (await fileExists(rp)) {
      result = await readJson(rp);
      if (result) break;
    }
    // 看门狗：批注窗口被用户/系统关掉时，不必再空等到超时。
    // 内部追加截图（关窗→截屏→重开）期间暂停判断，避免被误判为窗口消失。
    if (nowMs - lastProbe >= 700) {
      lastProbe = nowMs;
      if (nowMs >= suspendWatchUntil && pausedToken !== token) {
        try {
          var winList = await fw.list();
          var found = false;
          if (Array.isArray(winList)) {
            for (var wi = 0; wi < winList.length; wi++) {
              if (winList[wi] && String(winList[wi].id) === WINDOW_ID) { found = true; break; }
            }
          }
          if (found) sawWindow = true;
          else if (sawWindow) { windowGone = true; break; }
        } catch (eProbe) {}
      }
    }
    await Tools.System.sleep(250);
  }
  // 提交与关窗几乎同时发生，窗口刚消失时再给结果文件一点落盘时间。
  if (!result && windowGone) {
    for (var w = 0; w < 5; w++) {
      await Tools.System.sleep(200);
      if (await fileExists(rp)) { result = await readJson(rp); if (result) break; }
    }
  }
  var draft = await readJson(draftPath(token));
  var mergedShots = draftShotStates(session, draft);
  var mergedNote = draft && draft.note !== undefined && draft.note !== null ? String(draft.note) : (session.note || "");
  await cleanupOwnSession(token);
  await releaseSession(token);
  await deleteQuiet(rp);
  await deleteQuiet(partsPath(token));
  await deleteQuiet(draftPath(token));
  if (!result) {
    var interrupted = windowGone;
    var timeoutDetail = interrupted
      ? "批注窗口被关闭，未提交；已保存草稿，可从历史继续"
      : (timeoutReason === "hard"
        ? "已达单场批注最长时长，已关闭；草稿已保存，可从历史继续"
        : "长时间未操作，批注已自动关闭；草稿已保存，可从历史继续");
    await upsertHistory({
      id: historyId,
      updatedAt: Date.now(),
      status: interrupted ? "interrupted" : "timeout",
      note: mergedNote,
      shapes: mergedShots[0] ? mergedShots[0].shapes : [],
      shapesCount: mergedShots[0] ? mergedShots[0].shapes.length : 0,
      imagePath: mergedShots[0] ? mergedShots[0].imagePath : null,
      shots: mergedShots,
      shotsCount: mergedShots.length,
      error: timeoutDetail
    });
    if (interrupted) {
      return { ok: false, interrupted: true, error: "批注窗口已关闭，未提交；草稿已保留，可从历史继续", historyId: historyId, shotsCount: mergedShots.length };
    }
    return { ok: false, error: timeoutDetail + "（idleMs=" + timeoutMs + "，hardMs=" + hardCapMs + "）", timeout: true, timeoutReason: timeoutReason, elapsedMs: Date.now() - started, historyId: historyId, shotsCount: mergedShots.length };
  }
  if (result.cancelled) {
    await upsertHistory({
      id: historyId,
      updatedAt: Date.now(),
      status: "cancelled",
      note: mergedNote,
      shapes: mergedShots[0] ? mergedShots[0].shapes : [],
      shapesCount: mergedShots[0] ? mergedShots[0].shapes.length : 0,
      imagePath: mergedShots[0] ? mergedShots[0].imagePath : null,
      shots: mergedShots,
      shotsCount: mergedShots.length,
      error: "用户取消了批注"
    });
    return { ok: false, cancelled: true, error: "用户取消了批注", historyId: historyId };
  }
  if (!result.ok) {
    await upsertHistory({
      id: historyId,
      updatedAt: Date.now(),
      status: "failed",
      note: mergedNote,
      shapes: mergedShots[0] ? mergedShots[0].shapes : [],
      shapesCount: mergedShots[0] ? mergedShots[0].shapes.length : 0,
      imagePath: mergedShots[0] ? mergedShots[0].imagePath : null,
      shots: mergedShots,
      shotsCount: mergedShots.length,
      error: result.error || "保存批注失败"
    });
    return { ok: false, error: result.error || "保存批注失败", detail: result, historyId: historyId };
  }
  // 整组成功：每张的保存结果 + 底图 + 形状一起写进历史。
  var resShots = Array.isArray(result.shots) && result.shots.length ? result.shots : [{
    shotId: (sessionShotsArr[0] || {}).id || "s0",
    savedPath: result.savedPath,
    physicalPath: result.physicalPath,
    fileName: result.fileName,
    fileSize: result.fileSize,
    mime: result.mime,
    width: result.width,
    height: result.height,
    shapes: result.shapes,
    shapesData: result.shapesData
  }];
  var finalNote = result.note !== undefined && result.note !== null ? String(result.note) : mergedNote;
  var outShots = [];
  var histFinalShots = [];
  for (var ri = 0; ri < resShots.length; ri++) {
    var rsOut = resShots[ri];
    var rid = String(rsOut.shotId || ("s" + ri));
    var baseShot = null;
    for (var bi = 0; bi < mergedShots.length; bi++) {
      if (String(mergedShots[bi].id) === rid) { baseShot = mergedShots[bi]; break; }
    }
    var shapesArr = Array.isArray(rsOut.shapesData) && rsOut.shapesData.length ? rsOut.shapesData : (baseShot ? baseShot.shapes : []);
    outShots.push({
      id: rid,
      savedPath: rsOut.savedPath,
      physicalPath: rsOut.physicalPath,
      fileName: rsOut.fileName,
      fileSize: rsOut.fileSize || 0,
      mime: rsOut.mime,
      width: rsOut.width || 0,
      height: rsOut.height || 0,
      shapes: shapesArr.length
    });
    histFinalShots.push({
      id: rid,
      imagePath: baseShot ? baseShot.imagePath : null,
      sourcePath: baseShot ? baseShot.sourcePath : (rsOut.sourcePath || null),
      shapes: shapesArr,
      shapesCount: shapesArr.length,
      savedPath: rsOut.savedPath,
      fileName: rsOut.fileName,
      width: rsOut.width || 0,
      height: rsOut.height || 0
    });
  }
  var firstOut = outShots[0] || {};
  await upsertHistory({
    id: historyId,
    updatedAt: Date.now(),
    status: "done",
    note: finalNote,
    shapes: histFinalShots[0] ? histFinalShots[0].shapes : [],
    shapesCount: histFinalShots[0] ? histFinalShots[0].shapes.length : 0,
    imagePath: histFinalShots[0] ? histFinalShots[0].imagePath : null,
    shots: histFinalShots,
    shotsCount: histFinalShots.length,
    savedPath: firstOut.savedPath,
    physicalPath: firstOut.physicalPath,
    fileName: firstOut.fileName,
    width: firstOut.width || 0,
    height: firstOut.height || 0,
    delivered: null
  });
  return {
    ok: true,
    savedPath: firstOut.savedPath,
    physicalPath: firstOut.physicalPath,
    fileName: firstOut.fileName,
    fileSize: firstOut.fileSize || 0,
    mime: firstOut.mime,
    note: finalNote,
    width: firstOut.width || 0,
    height: firstOut.height || 0,
    shapes: result.shapes || (histFinalShots[0] ? histFinalShots[0].shapes.length : 0),
    shapesData: result.shapesData || [],
    shots: outShots,
    shotsCount: outShots.length,
    savedPaths: outShots.map(function (x) { return x.savedPath; }),
    historyId: historyId,
    sourcePath: result.sourcePath || (sessionShotsArr[0] ? sessionShotsArr[0].sourcePath : null),
    source: result.source || source,
    media: result.media || null,
    info: result.info || null,
    errors: result.errors || [],
    elapsedMs: Date.now() - started
  };
}

// 只用于 annotate_image（不需要先截屏）：自己抢锁后直接执行。
async function runAnnotator(opts) {
  var timeoutMs = Math.max(5000, Math.min(600000, Number(opts.timeoutMs) || 180000));
  var begin = await beginSession(Math.min(600000, sessionHardMs(timeoutMs) + 5000));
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

// 把带标注图片（1 张或多张）+ 说明作为真实用户消息发送到当前对话，并校验宿主回执。
async function deliverToChat(savedPath, note, opts) {
  opts = opts || {};
  var out = {
    ok: false,
    delivered: false,
    chatId: null,
    userMessageTimestamp: null,
    aiResponse: null,
    text: String(note === undefined || note === null ? "" : note),
    turn: opts.turn === "record" ? "record" : "execute",
    attachment: null,
    attachments: [],
    error: null
  };
  var list = Array.isArray(savedPath) ? savedPath : [savedPath];
  if (!list.length) { out.error = "缺少图片路径"; return out; }
  var attachments = [];
  for (var li = 0; li < list.length; li++) {
    var vfsPath = normalizeVfs(list[li]);
    if (!vfsPath) { out.error = "缺少图片路径"; return out; }
    var exists = await fileExists(vfsPath);
    if (!exists) { out.error = "图片不存在：" + String(list[li]); return out; }
    var info = null;
    try { info = await Tools.Files.info(vfsPath); } catch (e0) {}
    var fileSize = sizeOfInfo(info);
    var fileName = String(vfsPath).split("/").pop();
    var mimeType = mimeFromPath(fileName);
    var physical = physicalOf(vfsPath);
    out.attachments.push({ filePath: physical, vfsPath: vfsPath, fileName: fileName, mimeType: mimeType, fileSize: fileSize });
    attachments.push({
      filePath: physical,
      vfsPath: vfsPath,
      fileName: fileName,
      mimeType: mimeType,
      fileSize: fileSize,
      content: "",
      nodeId: null
    });
  }
  out.attachment = out.attachments[0] || null;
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
      attachments: attachments,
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
  // 用户消息只要已 committed 且带 userMessageTimestamp 就说明已经真正落库；
  // outcome.status 可能因随后的 AI 回合被停止/取消而变成 cancelled，这时不该判成“没发出去”。
  if (receipt.outcome.type !== "committed") {
    out.error = "消息未完成提交：outcome=" + JSON.stringify(receipt.outcome);
    return out;
  }
  if (receipt.outcome.userMessageTimestamp === undefined || receipt.outcome.userMessageTimestamp === null) {
    out.error = "回执缺少用户消息记录（userMessageTimestamp）";
    return out;
  }
  out.turnStatus = receipt.outcome.status || "completed";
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

// 从批注历史恢复一场未完成的批注（整组底图、说明、已画形状/序号），重新打开批注层继续编辑。
async function resume_annotation(args) {
  var id = args && (args.id || args.historyId) ? String(args.id || args.historyId) : "";
  var timeoutMs = Math.max(5000, Math.min(600000, Number(args && args.timeoutMs) || 180000));
  var arr = await readHistory();
  var entry = null;
  for (var i = arr.length - 1; i >= 0; i--) {
    var e = arr[i];
    if (!e || !e.id) continue;
    if (id) {
      if (String(e.id) === id) { entry = e; break; }
    } else if (e.status && e.status !== "done" && e.status !== "running") {
      entry = e; break;
    }
  }
  if (!entry) {
    return { ok: false, error: id ? "找不到对应的批注历史：" + id : "没有可继续的未完成批注记录" };
  }
  var source = entry.source || "image";
  var raw = [];
  if (Array.isArray(entry.shots) && entry.shots.length) {
    for (var si = 0; si < entry.shots.length; si++) {
      var hs = entry.shots[si] || {};
      var img = hs.imagePath ? String(hs.imagePath) : "";
      if (!img || !(await fileExists(img))) {
        if (hs.savedPath && await fileExists(String(hs.savedPath))) img = String(hs.savedPath);
      }
      if (!img || !(await fileExists(img))) continue;
      raw.push({
        id: hs.id ? String(hs.id) : ("s" + si),
        imagePath: img,
        shapes: Array.isArray(hs.shapes) ? hs.shapes : []
      });
    }
  }
  if (!raw.length) {
    var img0 = entry.imagePath ? String(entry.imagePath) : "";
    if (!img0 || !(await fileExists(img0))) {
      if (entry.savedPath && await fileExists(String(entry.savedPath))) img0 = String(entry.savedPath);
    }
    if (img0 && await fileExists(img0)) {
      raw.push({ id: "s0", imagePath: img0, shapes: Array.isArray(entry.shapes) ? entry.shapes : [] });
    }
  }
  if (!raw.length) {
    return { ok: false, error: "历史对应的底图已不存在，无法继续", historyId: entry.id };
  }
  var res = await runAnnotator({
    shots: raw,
    note: entry.note || "",
    timeoutMs: timeoutMs,
    source: source,
    allowAdd: source === "ball" || source === "screen",
    resumedFrom: entry.id
  });
  if (res && res.ok) res.resumedFrom = entry.id;
  return res;
}

// 收起批注层等待“再截一张”（供批注界面「继续截图」按钮调用）：
// 记录“已收起”状态、隐藏批注层并亮出悬浮球；之后用户切到要截的界面，点悬浮球即由 add_shot 截取。
async function collapse_annotation(args) {
  var s = await readJson(sessionPath());
  if (!s || !s.token) return { ok: false, error: "会话不存在" };
  if (!args || String(args.token || "") !== String(s.token)) return { ok: false, error: "会话 token 不匹配" };
  if (!sessionIsActive(s)) return { ok: false, error: "批注会话已过期" };
  if (s.allowAdd === false) return { ok: false, error: "当前批注会话不支持继续截图" };
  if (sessionShots(s).length >= 9) return { ok: false, error: "一次最多 9 张截图，已达上限" };
  s.paused = true;
  s.focusShotId = null;
  try { await writeJson(sessionPath(), s); } catch (e0) {}
  pausedToken = String(s.token);
  lastDraftToken = String(s.token);
  lastDraftAt = Date.now();
  var fw = ToolPkg.ui.floatingWindows;
  // 先亮出悬浮球，再隐藏批注层（最后一步，尽量降低隐藏后对本调用上下文的影响）
  var shown = false;
  try {
    await fw.show(BALL_ID);
    shown = true;
  } catch (e2) {}
  if (!shown) {
    try {
      if (ToolPkg && ToolPkg.ipc && ToolPkg.ipc.call) await ToolPkg.ipc.call("annotate.ball_reset", {});
    } catch (e3) {}
  }
  try { await fw.hide(WINDOW_ID); } catch (e1) {}
  return { ok: true, paused: true, shotsCount: sessionShots(s).length };
}

// 批注会话进行中追加一张新截图（由收起后点悬浮球触发，或工具直接调用）：
// 合并草稿 → 隐藏批注层和悬浮球 → 截当前屏 → 新图追加到会话末尾 → 重新显示批注层并回到宫格列表。
async function add_shot(args) {
  var s = await readJson(sessionPath());
  if (!s || !s.token) return { ok: false, error: "会话不存在" };
  if (!args || String(args.token || "") !== String(s.token)) return { ok: false, error: "会话 token 不匹配" };
  if (!sessionIsActive(s)) return { ok: false, error: "批注会话已过期" };
  var shots = sessionShots(s);
  if (shots.length >= 9) return { ok: false, error: "一次最多 9 张截图，已达上限" };
  if (s.allowAdd === false) return { ok: false, error: "当前批注会话不支持继续截图" };
  // 先把页面最近回传的草稿合并进会话，防止刚画的形状/说明丢失。
  var draft = await readJson(draftPath(s.token));
  mergeDraftIntoSession(s, draft);
  shots = sessionShots(s);
  s.shots = shots;
  var fw = ToolPkg.ui.floatingWindows;
  // 隐藏批注层（不关闭窗口，避免正在进行的关联调用被宿主取消）与悬浮球，确保截到的是下面的真实界面。
  try { await fw.hide(WINDOW_ID); } catch (e0) {}
  try { await fw.hide(BALL_ID); } catch (e1) {}
  await Tools.System.sleep(260);
  var cap = await captureScreen(s.token);
  if (!cap.ok) {
    // 截屏失败：恢复批注层与收起状态，让用户可再试。
    s.paused = true;
    s.focusShotId = null;
    try { await writeJson(sessionPath(), s); } catch (e2) {}
    pausedToken = String(s.token);
    lastDraftToken = String(s.token);
    lastDraftAt = Date.now();
    try { await fw.show(WINDOW_ID); } catch (e3) {}
    try { await fw.show(BALL_ID); } catch (e4) {}
    return { ok: false, error: cap.error || "截屏失败", restored: true };
  }
  var maxN = -1;
  for (var i = 0; i < shots.length; i++) {
    var m = /^s(\d+)$/.exec(String(shots[i].id || ""));
    if (m) maxN = Math.max(maxN, Number(m[1]));
  }
  var newId = "s" + (maxN + 1);
  var shot = { id: newId, sourcePath: cap.vfs, imagePath: cap.vfs, shapes: [] };
  var base = basePathForShot(s.token, newId, cap.vfs);
  try {
    await deleteQuiet(base);
    try { await Tools.Files.copy(cap.vfs, base, false); } catch (eCp) {}
    if (await fileExists(base)) shot.imagePath = base;
  } catch (eBase) {}
  shots.push(shot);
  s.shots = shots;
  s.paused = false;
  s.focusShotId = null;
  try { await writeJson(sessionPath(), s); } catch (e5) {}
  if (cap.temp && shot.imagePath !== cap.vfs) await deleteQuiet(cap.vfs);
  // 重新显示批注层（窗口仍在就用 show，被收走才重新 open）。
  var reshown = false;
  try {
    await fw.show(WINDOW_ID);
    reshown = true;
  } catch (eShow) {}
  if (!reshown) {
    try {
      await fw.open({ id: WINDOW_ID, route: ROUTE_ANNOTATOR, fill: true, state: { token: s.token }, options: { clickThrough: false, focusable: true } });
    } catch (e6) {}
  }
  pausedToken = "";
  suspendWatchUntil = 0;
  lastDraftToken = String(s.token);
  lastDraftAt = Date.now();
  return { ok: true, shotId: newId, shotsCount: shots.length };
}


// 把当前会话里的某一张截图移除（宫格瓦片右上角 × 调用）：同步进会话文件，避免收起/追加截图后又被旧会话带回宫格。
async function remove_shot(args) {
  var s = await readJson(sessionPath());
  if (!s || !s.token) return { ok: false, error: "会话不存在" };
  if (!args || String(args.token || "") !== String(s.token)) return { ok: false, error: "会话 token 不匹配" };
  if (!sessionIsActive(s)) return { ok: false, error: "批注会话已过期" };
  var shotId = String(args.shotId || args.id || "");
  if (!shotId) return { ok: false, error: "缺少截图 id" };
  var shots = sessionShots(s);
  if (shots.length <= 1) return { ok: false, error: "至少保留一张截图" };
  var next = [];
  var found = false;
  for (var i = 0; i < shots.length; i++) {
    if (String(shots[i].id) === shotId) { found = true; continue; }
    next.push(shots[i]);
  }
  if (!found || next.length === shots.length) return { ok: false, error: "没有找到这张截图" };
  s.shots = next;
  if (String(s.focusShotId || "") === shotId) s.focusShotId = null;
  try {
    await writeJson(sessionPath(), s);
  } catch (eW) {
    return { ok: false, error: errText(eW) };
  }
  try {
    var d = await readJson(draftPath(s.token));
    if (d && Array.isArray(d.shots)) {
      var nd = [];
      for (var di = 0; di < d.shots.length; di++) {
        if (d.shots[di] && String(d.shots[di].id) !== shotId) nd.push(d.shots[di]);
      }
      d.shots = nd;
      await writeJson(draftPath(s.token), d);
    }
  } catch (eD) {}
  lastDraftToken = String(s.token);
  lastDraftAt = Date.now();
  return { ok: true, shotId: shotId, shotsCount: next.length };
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
  var begin = await beginSession(Math.min(600000, sessionHardMs(timeoutMs) + delay + 5000));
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
  var hist = [];
  try { hist = await readHistory(); } catch (e0) { hist = []; }
  var history = [];
  for (var h = hist.length - 1; h >= 0 && history.length < 30; h--) {
    var rec = hist[h];
    if (!rec || !rec.id) continue;
    var st = String(rec.status || "");
    history.push({
      id: rec.id,
      status: st,
      at: Number(rec.at) || 0,
      updatedAt: Number(rec.updatedAt) || 0,
      note: String(rec.note || ""),
      shapes: rec.shapesCount !== undefined ? Number(rec.shapesCount) || 0 : (Array.isArray(rec.shapes) ? rec.shapes.length : 0),
      source: rec.source || "",
      savedPath: rec.savedPath || null,
      fileName: rec.fileName || null,
      imagePath: rec.imagePath || null,
      delivered: rec.delivered === undefined ? null : rec.delivered,
      error: rec.error || null,
      resumedFrom: rec.resumedFrom || null,
      resumable: !!(rec.imagePath && st && st !== "done" && st !== "running")
    });
  }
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
      items.push({ name: n, size: Number(e.size) || 0, time: timeMs(e.lastModified) });
    }
    items.sort(function (a, b) { return b.time - a.time; });
    return { ok: true, items: items.slice(0, limit), history: history, dir: OUT_PHYS };
  } catch (e) {
    return { ok: true, items: [], history: history, dir: OUT_PHYS };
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
  // 批注层已收起等待「再截一张」（session.paused=true）：此时点悬浮球不再新开一场，而是直接追加一张截图并回到宫格列表。
  try {
    var cur = await readJson(sessionPath());
    if (cur && cur.token && cur.paused && sessionIsActive(cur) && cur.allowAdd !== false) {
      return await add_shot({ token: cur.token });
    }
  } catch (ePaused) {}
  // 入口统一闸门：已有批注进行中时直接拒绝，不隐藏悬浮球、不截屏。
  if (await hasActiveSession()) {
    return { ok: false, busy: true, error: "已有批注正在进行中，请先完成或取消后再试" };
  }
  var timeoutMs = Math.max(5000, Math.min(600000, Number(args && args.timeoutMs) || 180000));
  // 先抢会话锁，再隐藏悬浮球并截屏：截屏与临时文件都归属于本场会话。
  var begin = await beginSession(Math.min(600000, sessionHardMs(timeoutMs) + 5000));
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
    var deliverPaths = [];
    if (Array.isArray(result.savedPaths) && result.savedPaths.length) deliverPaths = result.savedPaths;
    else if (result.savedPath) deliverPaths = [result.savedPath];
    var delivery = await deliverToChat(deliverPaths, result.note || "", {
      turn: args && args.turn ? String(args.turn) : "execute"
    });
    try {
      await patchHistory(result.historyId, {
        delivered: !!delivery.ok,
        chatId: delivery.chatId || null,
        userMessageTimestamp: delivery.userMessageTimestamp || null,
        deliverError: delivery.ok ? null : (delivery.error || "发送未通过回执校验")
      });
    } catch (eHist) {}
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
      savedPaths: result.savedPaths || [result.savedPath],
      shots: result.shots || [],
      shotsCount: result.shotsCount || 1,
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
exports.save_draft = save_draft;
exports.resume_annotation = resume_annotation;
exports.add_shot = add_shot;
exports.remove_shot = remove_shot;
exports.collapse_annotation = collapse_annotation;
exports.ball_quick = ball_quick;
exports.ball_reset = ball_reset;
