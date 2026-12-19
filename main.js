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
