// ToolPkg 主入口：注册批注悬浮层、截屏提示层、常驻悬浮球与工具箱首页。
const home = require("./ui/annotate_home.ui.js").default;
const annotator = require("./ui/annotator.ui.js").default;
const captureHint = require("./ui/capture_hint.ui.js").default;
const ball = require("./ui/ball.ui.js").default;

const BALL_ID = "annotate_ball";
const BALL_ROUTE = "toolpkg:com.operit.screen_annotate:ui:ball";
const BALL_SIZE = 52;
const BALL_DEFAULT_X = 332;
const BALL_DEFAULT_Y = 420;

// 本次运行时是否已有可用的悬浮球窗口；运行时重建后归零，由看门狗补建。
let ballReady = false;
let ballGaveUp = false;

async function ensureBall() {
  var fw = ToolPkg.ui.floatingWindows;
  try { await fw.close(BALL_ID); } catch (e0) {}
  var content = {
    route: BALL_ROUTE,
    fill: false,
    state: {},
    options: {
      x: BALL_DEFAULT_X,
      y: BALL_DEFAULT_Y,
      width: BALL_SIZE,
      height: BALL_SIZE,
      alwaysOnTop: true,
      focusable: false,
      draggable: true,
      clickThrough: false
    }
  };
  try {
    var res = await fw.set(BALL_ID, content);
    if (res === "shown") {
      ballReady = true;
      ballGaveUp = false;
      return;
    }
    if (res === "permission_required" && !ballGaveUp) {
      ballGaveUp = true;
      try { await fw.requestPermission(); } catch (e1) {}
      try {
        var res2 = await fw.set(BALL_ID, content);
        if (res2 === "shown") ballReady = true;
      } catch (e2) {}
      return;
    }
    if (res === "unsupported") ballGaveUp = true;
  } catch (e3) {}
}

function closeBall() {
  ballReady = false;
  try {
    var p = ToolPkg.ui.floatingWindows.close(BALL_ID);
    if (p && p.catch) p.catch(function () {});
  } catch (e) {}
}

function onBallCreate() {
  ballReady = false;
  ballGaveUp = false;
  ensureBall();
}

function onBallTerminate() {
  closeBall();
}

function onBallWatch() {
  if (ballReady || ballGaveUp) return;
  return ensureBall();
}

// —— 批注界面内部数据通道（仅插件内 JS 的 IPC，不注册为模型可调用的工具）——
function ipcSessionPath() {
  return getPluginConfigDir() + "/current-session.json";
}

async function ipcReadText(p) {
  var r = await Tools.Files.read(p);
  if (r && typeof r === "object" && r.content !== undefined) return r.content;
  return r;
}

async function ipcGetSession(payload, meta) {
  try {
    // 只有批注界面路由的 UI 上下文可以读取待批注底图；其它调用方（含工具沙箱）一律拒绝。
    var caller = meta && meta.callerContextKey ? String(meta.callerContextKey) : "";
    if (!caller || !/annotator/i.test(caller)) {
      return { ok: false, error: "拒绝访问批注会话：调用方不是批注界面", _caller: caller, _meta: meta || null };
    }
    var txt = await ipcReadText(ipcSessionPath());
    if (!txt) return { ok: false, error: "没有待批注的会话" };
    var s = JSON.parse(txt);
    if (!s || !s.token || !s.imagePath) return { ok: false, error: "没有待批注的会话" };
    var bin = await Tools.Files.readBinary(s.imagePath);
    var b64 = bin && (bin.contentBase64 || (bin.data && bin.data.contentBase64));
    if (!b64) return { ok: false, error: "读取图片失败" };
    var lower = String(s.imagePath).toLowerCase();
    var mime = lower.slice(-4) === ".png" ? "image/png" : lower.slice(-5) === ".webp" ? "image/webp" : lower.slice(-4) === ".gif" ? "image/gif" : "image/jpeg";
    return {
      ok: true,
      token: s.token,
      imageBase64: String(b64),
      mime: mime,
      note: s.note || "",
      source: s.source || "image",
      _caller: caller
    };
  } catch (e) {
    return { ok: false, error: "读取批注会话失败：" + String(e && e.message ? e.message : e) };
  }
}

async function ipcLog(payload) {
  try {
    var p = getPluginConfigDir() + "/ui-log.json";
    var arr = [];
    try {
      var old = await ipcReadText(p);
      if (old) {
        var parsed = JSON.parse(old);
        if (Array.isArray(parsed)) arr = parsed;
      }
    } catch (e0) {}
    arr.push({
      kind: payload && payload.kind ? String(payload.kind) : "event",
      data: payload && payload.data !== undefined && payload.data !== null ? String(payload.data).slice(0, 2000) : null,
      error: payload && payload.error !== undefined && payload.error !== null ? String(payload.error).slice(0, 2000) : null,
      at: Date.now()
    });
    if (arr.length > 60) arr = arr.slice(arr.length - 60);
    var text = JSON.stringify(arr);
    try { await Tools.Files.deleteFile(p, false); } catch (e1) {}
    await Tools.Files.create(p, text);
    return { ok: true, count: arr.length };
  } catch (e) {
    return { ok: false };
  }
}

// 批注会话的单例闸门：在 main（单线程）里按 token 原子地抢占/释放，杜绝并行覆盖。
let sessionLockToken = null;
let sessionLockAt = 0;
let sessionLockTimeoutMs = 0;

function ipcSessionLock(payload) {
  var action = String((payload && payload.action) || "");
  var token = String((payload && payload.token) || "");
  var now = Date.now();
  if (action === "acquire") {
    if (!token) return { ok: false, error: "缺少会话标识" };
    if (sessionLockToken && sessionLockToken !== token) {
      var age = now - sessionLockAt;
      if (age < 0 || age < sessionLockTimeoutMs + 5000) {
        return { ok: false, busy: true, error: "已有批注正在进行中，请先完成或取消后再试" };
      }
    }
    sessionLockToken = token;
    sessionLockAt = now;
    sessionLockTimeoutMs = Math.max(5000, Math.min(600000, Number(payload && payload.timeoutMs) || 180000));
    return { ok: true, acquired: true };
  }
  if (action === "release") {
    if (sessionLockToken === token) {
      sessionLockToken = null;
      sessionLockAt = 0;
      sessionLockTimeoutMs = 0;
      return { ok: true, released: true };
    }
    return { ok: true, released: false, error: "会话标识不匹配，未释放他人会话" };
  }
  if (action === "probe") {
    var held = false;
    if (sessionLockToken) {
      var age2 = now - sessionLockAt;
      held = age2 < 0 || age2 < sessionLockTimeoutMs + 5000;
    }
    return { ok: true, busy: held };
  }
  return { ok: false, error: "未知操作" };
}

// 模块加载时立即注册内部通道（与 registerToolPkg 的调用时机解耦）。
try {
  ToolPkg.ipc.on("annotate.get_session", ipcGetSession);
  ToolPkg.ipc.on("annotate.log", ipcLog);
  ToolPkg.ipc.on("annotate.session_lock", ipcSessionLock);
} catch (eIpcTop) {}

function registerToolPkg() {
  ToolPkg.registerUiRoute({
    id: "annotator",
    route: "toolpkg:com.operit.screen_annotate:ui:annotator",
    runtime: "compose_dsl",
    screen: annotator,
    keepAlive: true,
    title: {
      zh: "批注截图",
      en: "Annotate Screenshot"
    }
  });

  ToolPkg.registerUiRoute({
    id: "capture_hint",
    route: "toolpkg:com.operit.screen_annotate:ui:capture_hint",
    runtime: "compose_dsl",
    screen: captureHint,
    keepAlive: true,
    title: {
      zh: "准备截屏",
      en: "Preparing Capture"
    }
  });

  ToolPkg.registerUiRoute({
    id: "ball",
    route: BALL_ROUTE,
    runtime: "compose_dsl",
    screen: ball,
    keepAlive: true,
    title: {
      zh: "屏幕批注悬浮球",
      en: "Screen Annotate Ball"
    }
  });

  ToolPkg.registerToolboxUiModule({
    id: "annotate_home",
    runtime: "compose_dsl",
    screen: home,
    params: {},
    title: {
      zh: "屏幕批注",
      en: "Screen Annotate"
    }
  });

  ToolPkg.registerNavigationEntry({
    id: "annotate_home_entry",
    route: "toolpkg:com.operit.screen_annotate:ui:annotate_home",
    surface: "toolbox",
    title: {
      zh: "屏幕批注",
      en: "Screen Annotate"
    }
  });

  ToolPkg.registerAppLifecycleHook({
    id: "annotate_ball_create",
    event: "application_on_create",
    function: onBallCreate
  });

  ToolPkg.registerAppLifecycleHook({
    id: "annotate_ball_terminate",
    event: "application_on_terminate",
    function: onBallTerminate
  });

  // 运行时启动后轮询补建，直到悬浮球真正创建成功（热重载后旧窗口会失效）。
  ToolPkg.registerHostEventHook({
    id: "annotate_ball_watch",
    source: "interval",
    trigger: { kind: "interval", intervalMs: 1500 },
    function: onBallWatch
  });

  try { ensureBall(); } catch (e) {}

  return true;
}

exports.registerToolPkg = registerToolPkg;
exports.ensureBall = ensureBall;
exports.onBallCreate = onBallCreate;
exports.onBallTerminate = onBallTerminate;
exports.onBallWatch = onBallWatch;
