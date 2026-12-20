// 批注悬浮层：WebView 内用 Canvas 在真实截图上圈画，导出带标注 JPEG 后经自定义 URL 回传。
var ORIGIN = "https://annotator.local/";
var PAGE = { token: "", html: "" };

function escapeForScript(s) {
  return JSON.stringify(String(s))
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
}

function buildHtml(dataUrl, note, autoSend) {
  var L = [];
  var subText = autoSend
    ? "圈出要点，点完成即发送到当前对话"
    : "圈出要点，完成后保存（不发送到对话）";
  var noteHint = autoSend
    ? "补充说明（可选），会和标注图一起发送到当前对话"
    : "补充说明（可选），会和标注图一起保存";
  L.push('<!doctype html>');
  L.push('<html><head><meta charset="utf-8">');
  L.push('<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">');
  L.push('<style>');
  L.push(':root{--bg:#F5F6F8;--card:#FFFFFF;--ink:#111114;--sub:#7C828C;--faint:#A6ABB3;--line:#ECEEF2;--accent:#FF612E;--accent-soft:#FFF1EB;}');
  L.push('*{box-sizing:border-box;-webkit-tap-highlight-color:transparent;}');
  L.push('html,body{margin:0;height:100%;background:var(--bg);overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Noto Sans SC",sans-serif;color:var(--ink);}');
  L.push('#app{height:100%;display:flex;flex-direction:column;padding:12px 14px 12px;gap:10px;}');
  L.push('header{background:var(--card);border-radius:18px;padding:8px 10px;display:flex;align-items:center;gap:10px;flex:0 0 auto;box-shadow:0 4px 18px rgba(17,20,26,.05);}');
  L.push('.iconbtn{width:36px;height:36px;border:none;border-radius:50%;background:transparent;color:var(--ink);display:flex;align-items:center;justify-content:center;padding:0;flex:0 0 auto;}');
  L.push('.iconbtn:active{background:#F2F3F5;}');
  L.push('.titlewrap{flex:1;min-width:0;display:flex;flex-direction:column;justify-content:center;}');
  L.push('.title{font-size:15px;font-weight:650;line-height:1.2;letter-spacing:.01em;}');
  L.push('.sub{font-size:11px;color:#8A909A;margin-top:2px;}');
  L.push('.done{height:36px;padding:0 16px;border:none;border-radius:999px;background:var(--accent);color:#fff;font-size:14px;font-weight:600;letter-spacing:.02em;flex:0 0 auto;}');
  L.push('.done:active{filter:brightness(.96);}');
  L.push('.done[disabled]{opacity:.6;}');
  L.push('#stage{position:relative;flex:1;min-height:0;display:flex;align-items:center;justify-content:center;padding:0 0 18px;}');
  L.push('.shot-card{background:var(--card);border-radius:18px;padding:5px;box-shadow:0 12px 32px rgba(17,20,26,.10);display:flex;align-items:center;justify-content:center;max-width:100%;max-height:100%;}');
  L.push('canvas{display:block;border-radius:13px;touch-action:none;background:#fff;cursor:crosshair;}');
  L.push('#hint{position:absolute;left:0;right:0;bottom:0;text-align:center;font-size:11px;color:#9AA0A8;letter-spacing:.02em;pointer-events:none;}');
  L.push('footer{display:flex;flex-direction:column;gap:8px;flex:0 0 auto;}');
  L.push('.note-card{background:var(--card);border-radius:14px;padding:7px 12px;box-shadow:0 4px 18px rgba(17,20,26,.04);}');
  L.push('#note{width:100%;border:none;outline:none;resize:none;background:transparent;font-family:inherit;font-size:13px;line-height:20px;color:var(--ink);height:40px;padding:0;margin:0;display:block;overflow:hidden;}');
  L.push('#note::placeholder{color:#A6ABB3;}');
  L.push('.toolbar{background:var(--card);border-radius:18px;padding:7px 8px;display:flex;align-items:center;box-shadow:0 6px 22px rgba(17,20,26,.06);}');
  L.push('.tools,.colors{display:flex;align-items:center;gap:2px;}');
  L.push('.tool{width:36px;height:36px;border:none;border-radius:12px;background:transparent;color:#15171A;display:flex;align-items:center;justify-content:center;padding:0;}');
  L.push('.tool.active{background:var(--accent-soft);color:var(--accent);}');
  L.push('.tool:active{background:#F1F2F4;}');
  L.push('.tool.active:active{background:var(--accent-soft);}');
  L.push('.spacer{flex:1;}');
  L.push('.sep{width:1px;height:20px;background:var(--line);margin:0 5px;}');
  L.push('.dot{width:20px;height:20px;border-radius:50%;border:2px solid #fff;padding:0;box-shadow:0 0 0 1px #E3E6EA;margin:0 2px;}');
  L.push('.dot.active{box-shadow:0 0 0 2px #111114;}');
  L.push('</style></head><body>');
  L.push('<div id="app">');
  L.push('  <header>');
  L.push('    <button class="iconbtn" id="cancel" aria-label="取消">');
  L.push('      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 6l12 12M18 6L6 18"/></svg>');
  L.push('    </button>');
  L.push('    <div class="titlewrap">');
  L.push('      <div class="title">批注截图</div>');
  L.push('      <div class="sub">' + subText + '</div>');
  L.push('    </div>');
  L.push('    <button class="done" id="done">完成</button>');
  L.push('  </header>');
  L.push('  <div id="stage">');
  L.push('    <div class="shot-card"><canvas id="c"></canvas></div>');
  L.push('    <div id="hint">自由圈画重点 · 可撤销或清空</div>');
  L.push('  </div>');
  L.push('  <footer>');
  L.push('    <div class="note-card"><textarea id="note" maxlength="400" placeholder="' + noteHint + '"></textarea></div>');
  L.push('    <div class="toolbar">');
  L.push('      <div class="tools">');
  L.push('        <button class="tool active" id="tool-pen" aria-label="画笔">');
  L.push('          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l4-1 10.5-10.5a1.8 1.8 0 0 0 0-2.6l-.4-.4a1.8 1.8 0 0 0-2.6 0L5 16l-1 4z"/><path d="M13.5 6.5l4 4"/></svg>');
  L.push('        </button>');
  L.push('        <button class="tool" id="tool-rect" aria-label="矩形">');
  L.push('          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="6" width="16" height="12" rx="2.5"/></svg>');
  L.push('        </button>');
  L.push('        <button class="tool" id="tool-arrow" aria-label="箭头">');
  L.push('          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19L19 5"/><path d="M11 5h8v8"/></svg>');
  L.push('        </button>');
  L.push('        <button class="tool" id="tool-undo" aria-label="撤销">');
  L.push('          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 7L4 12l5 5"/><path d="M4 12h9a6 6 0 0 1 6 6"/></svg>');
  L.push('        </button>');
  L.push('        <button class="tool" id="tool-clear" aria-label="清空">');
  L.push('          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16"/><path d="M9 7V5h6v2"/><path d="M6.5 7l1 12h9l1-12"/><path d="M10 11v5M14 11v5"/></svg>');
  L.push('        </button>');
  L.push('      </div>');
  L.push('      <div class="spacer"></div>');
  L.push('      <div class="sep"></div>');
  L.push('      <div class="colors">');
  L.push('        <button class="dot active" data-color="#FF612E" style="background:#FF612E" aria-label="橙色"></button>');
  L.push('        <button class="dot" data-color="#111114" style="background:#111114" aria-label="黑色"></button>');
  L.push('        <button class="dot" data-color="#2F80ED" style="background:#2F80ED" aria-label="蓝色"></button>');
  L.push('        <button class="dot" data-color="#27AE60" style="background:#27AE60" aria-label="绿色"></button>');
  L.push('      </div>');
  L.push('    </div>');
  L.push('  </footer>');
  L.push('</div>');
  L.push('<img id="photo" style="display:none" alt="">');
  L.push('<script>');
  L.push('var NOTE_INIT = ' + escapeForScript(note || "") + ';');
  L.push('var img = document.getElementById("photo");');
  L.push('var canvas = document.getElementById("c");');
  L.push('var c2d = canvas.getContext("2d");');
  L.push('var W = 0, H = 0, shapes = [], draft = null, tool = "pen", color = "#FF612E", exporting = false;');
  L.push('function lw() { return Math.max(6, Math.round(Math.min(W, H) * 0.012)); }');
  L.push('function drawShape(g, s) {');
  L.push('  g.save(); g.strokeStyle = s.color; g.fillStyle = s.color; g.lineWidth = s.lw; g.lineCap = "round"; g.lineJoin = "round";');
  L.push('  if (s.tool === "pen") {');
  L.push('    var pts = s.points || [];');
  L.push('    if (pts.length) {');
  L.push('      g.beginPath(); g.moveTo(pts[0].x, pts[0].y);');
  L.push('      for (var i = 1; i < pts.length; i++) {');
  L.push('        var p0 = pts[i - 1], p1 = pts[i];');
  L.push('        var mx = (p0.x + p1.x) / 2, my = (p0.y + p1.y) / 2;');
  L.push('        g.quadraticCurveTo(p0.x, p0.y, mx, my);');
  L.push('      }');
  L.push('      var last = pts[pts.length - 1];');
  L.push('      g.lineTo(last.x, last.y); g.stroke();');
  L.push('    }');
  L.push('  } else if (s.tool === "rect") {');
  L.push('    var x = Math.min(s.x1, s.x2), y = Math.min(s.y1, s.y2);');
  L.push('    g.strokeRect(x, y, Math.abs(s.x2 - s.x1), Math.abs(s.y2 - s.y1));');
  L.push('  } else if (s.tool === "arrow") {');
  L.push('    var ang = Math.atan2(s.y2 - s.y1, s.x2 - s.x1);');
  L.push('    var len = s.lw * 3.6;');
  L.push('    g.beginPath(); g.moveTo(s.x1, s.y1); g.lineTo(s.x2, s.y2); g.stroke();');
  L.push('    g.beginPath(); g.moveTo(s.x2, s.y2);');
  L.push('    g.lineTo(s.x2 - len * Math.cos(ang - 0.44), s.y2 - len * Math.sin(ang - 0.44));');
  L.push('    g.lineTo(s.x2 - len * Math.cos(ang + 0.44), s.y2 - len * Math.sin(ang + 0.44));');
  L.push('    g.closePath(); g.fill();');
  L.push('  }');
  L.push('  g.restore();');
  L.push('}');
  L.push('function render() {');
  L.push('  if (!W || !H) return;');
  L.push('  c2d.clearRect(0, 0, W, H);');
  L.push('  c2d.drawImage(img, 0, 0, W, H);');
  L.push('  for (var i = 0; i < shapes.length; i++) drawShape(c2d, shapes[i]);');
  L.push('  if (draft) drawShape(c2d, draft);');
  L.push('}');
  L.push('function fit() {');
  L.push('  if (!W) return;');
  L.push('  var stage = document.getElementById("stage");');
  L.push('  var maxW = Math.max(40, stage.clientWidth - 10);');
  L.push('  var maxH = Math.max(40, stage.clientHeight - 30);');
  L.push('  var s = Math.min(maxW / W, maxH / H);');
  L.push('  canvas.style.width = Math.max(1, Math.round(W * s)) + "px";');
  L.push('  canvas.style.height = Math.max(1, Math.round(H * s)) + "px";');
  L.push('}');
  L.push('function pt(e) {');
  L.push('  var r = canvas.getBoundingClientRect();');
  L.push('  return { x: (e.clientX - r.left) / Math.max(1, r.width) * W, y: (e.clientY - r.top) / Math.max(1, r.height) * H };');
  L.push('}');
  L.push('function onDown(e) {');
  L.push('  if (e.pointerType === "mouse" && e.button !== undefined && e.button !== 0) return;');
  L.push('  e.preventDefault();');
  L.push('  if (draft || !W) return;');
  L.push('  var p = pt(e);');
  L.push('  var s = { tool: tool, color: color, lw: lw(), pointerId: e.pointerId };');
  L.push('  if (tool === "pen") s.points = [p]; else { s.x1 = p.x; s.y1 = p.y; s.x2 = p.x; s.y2 = p.y; }');
  L.push('  draft = s;');
  L.push(' 	try { canvas.setPointerCapture(e.pointerId); } catch (err) {}');
  L.push('  render();');
  L.push('}');
  L.push('function onMove(e) {');
  L.push('  if (!draft || e.pointerId !== draft.pointerId) return;');
  L.push('  e.preventDefault();');
  L.push('  var p = pt(e);');
  L.push('  if (draft.tool === "pen") {');
  L.push('    var pts = draft.points; var last = pts[pts.length - 1];');
  L.push('    if (Math.abs(last.x - p.x) + Math.abs(last.y - p.y) >= 1.2) pts.push(p);');
  L.push('  } else { draft.x2 = p.x; draft.y2 = p.y; }');
  L.push('  render();');
  L.push('}');
  L.push('function onUp(e) {');
  L.push('  if (!draft) return;');
  L.push('  if (e.pointerId !== undefined && draft.pointerId !== e.pointerId) return;');
  L.push('  var s = draft; draft = null;');
  L.push('  var valid = s.tool === "pen" ? (s.points && s.points.length > 0) : (Math.abs(s.x2 - s.x1) > 6 || Math.abs(s.y2 - s.y1) > 6);');
  L.push('  if (valid) shapes.push(s);');
  L.push('  render();');
  L.push('}');
  L.push('canvas.addEventListener("pointerdown", onDown);');
  L.push('canvas.addEventListener("pointermove", onMove);');
  L.push('canvas.addEventListener("pointerup", onUp);');
  L.push('canvas.addEventListener("pointercancel", onUp);');
  L.push('var TOOL_HINTS = { pen: "自由圈画重点", rect: "框出问题区域", arrow: "指向具体位置" };');
  L.push('function setTool(t) {');
  L.push('  tool = t;');
  L.push('  ["pen", "rect", "arrow"].forEach(function (k) { document.getElementById("tool-" + k).classList.toggle("active", k === t); });');
  L.push('  document.getElementById("hint").textContent = TOOL_HINTS[t] + " · 可撤销或清空";');
  L.push('}');
  L.push('document.getElementById("tool-pen").onclick = function () { setTool("pen"); };');
  L.push('document.getElementById("tool-rect").onclick = function () { setTool("rect"); };');
  L.push('document.getElementById("tool-arrow").onclick = function () { setTool("arrow"); };');
  L.push('document.getElementById("tool-undo").onclick = function () { if (shapes.length) { shapes.pop(); render(); } };');
  L.push('document.getElementById("tool-clear").onclick = function () { if (shapes.length || draft) { shapes = []; draft = null; render(); } };');
  L.push('var dots = document.querySelectorAll(".dot");');
  L.push('for (var di = 0; di < dots.length; di++) {');
  L.push('  dots[di].onclick = function () {');
  L.push('    color = this.getAttribute("data-color");');
  L.push('    for (var dj = 0; dj < dots.length; dj++) dots[dj].classList.toggle("active", dots[dj] === this);');
  L.push('  };');
  L.push('}');
  L.push('function finish() {');
  L.push('  if (exporting || !W) return;');
  L.push('  exporting = true;');
  L.push('  var btn = document.getElementById("done");');
  L.push('  btn.disabled = true; btn.textContent = "保存中…";');
  L.push('  setTimeout(function () {');
  L.push('    try {');
  L.push('      var out = document.createElement("canvas"); out.width = W; out.height = H;');
  L.push('      var g = out.getContext("2d");');
  L.push('      g.fillStyle = "#FFFFFF"; g.fillRect(0, 0, W, H);');
  L.push('      g.drawImage(img, 0, 0, W, H);');
  L.push('      for (var i = 0; i < shapes.length; i++) drawShape(g, shapes[i]);');
  L.push('      var jpg = out.toDataURL("image/jpeg", 0.86);');
  L.push('      if (jpg.length > 900000) {');
  L.push('        var factor = Math.min(1, 2000 / Math.max(W, H));');
  L.push('        if (factor < 1) {');
  L.push('          var small = document.createElement("canvas");');
  L.push('          small.width = Math.round(W * factor); small.height = Math.round(H * factor);');
  L.push('          var sg = small.getContext("2d");');
  L.push('          sg.fillStyle = "#FFFFFF"; sg.fillRect(0, 0, small.width, small.height);');
  L.push('          sg.imageSmoothingQuality = "high";');
  L.push('          sg.drawImage(out, 0, 0, small.width, small.height);');
  L.push('          jpg = small.toDataURL("image/jpeg", 0.82);');
  L.push('        } else {');
  L.push('          jpg = out.toDataURL("image/jpeg", 0.78);');
  L.push('        }');
  L.push('      }');
  L.push('      var note = document.getElementById("note").value || "";');
  L.push('      location.href = "annotate-submit://done?d=" + encodeURIComponent(jpg) + "&note=" + encodeURIComponent(note) + "&w=" + W + "&h=" + H + "&n=" + shapes.length;');
  L.push('    } catch (e) { console.log("EXPORT_ERR " + e); btn.disabled = false; btn.textContent = "完成"; exporting = false; }');
  L.push('  }, 30);');
  L.push('}');
  L.push('document.getElementById("done").onclick = finish;');
  L.push('document.getElementById("cancel").onclick = function () { location.href = "annotate-submit://cancel"; };');
  L.push('img.onload = function () {');
  L.push('  W = img.naturalWidth; H = img.naturalHeight;');
  L.push('  if (!W || !H) { console.log("IMG_EMPTY"); return; }');
  L.push('  canvas.width = W; canvas.height = H;');
  L.push('  fit(); render();');
  L.push('};');
  L.push('img.onerror = function () { console.log("IMG_LOAD_ERROR"); };');
  L.push('document.getElementById("note").value = NOTE_INIT;');
  L.push('window.addEventListener("resize", function () { fit(); });');
  L.push('img.src = ' + escapeForScript(dataUrl) + ';');
  L.push('</scr' + 'ipt></body></html>');
  return L.join('\n');
}

function Annotator(ctx) {
  var UI = ctx.UI;
  var M = ctx.Modifier;
  var readyState = ctx.useState("annotator_ready", false);
  var errState = ctx.useState("annotator_error", "");
  var ready = readyState[0];
  var setReady = readyState[1];
  var errText = errState[0];
  var setErrText = errState[1];

  function log(kind, data, error) {
    try {
      if (ToolPkg && ToolPkg.ipc && ToolPkg.ipc.call) {
        ToolPkg.ipc.call("annotate.log", {
          kind: kind,
          data: data !== undefined && data !== null ? String(data).slice(0, 2000) : null,
          error: error !== undefined && error !== null ? String(error).slice(0, 2000) : null
        }).catch(function () {});
      }
    } catch (e) {}
  }

  function pullSession() {
    if (ToolPkg && ToolPkg.ipc && ToolPkg.ipc.call) {
      return ToolPkg.ipc.call("annotate.get_session", {});
    }
    return Promise.reject(new Error("当前运行时不支持插件内部会话通道"));
  }

  function initialize() {
    pullSession().then(function (res) {
      var s = res;
      if (typeof s === "string") { try { s = JSON.parse(s); } catch (e) { s = null; } }
      if (!s || !s.ok || !s.imageBase64) {
        log("session_error", s && s._meta ? JSON.stringify(s._meta).slice(0, 800) : null, (s && s.error) || "没有会话");
        setErrText(((s && s.error) || "没有待批注的图片") + (s && s._caller ? " [caller=" + s._caller + "]" : ""));
        setReady(true);
        return;
      }
      PAGE.token = String(s.token || "");
      var dataUrl = "data:" + (s.mime || "image/png") + ";base64," + s.imageBase64;
      PAGE.html = buildHtml(dataUrl, s.note || "", String(s.source || "") === "ball");
      log("session_loaded", JSON.stringify({ token: PAGE.token, htmlLen: PAGE.html.length, caller: s._caller || "" }), null);
      setReady(true);
    }).catch(function (e) {
      var msg = String(e && e.message ? e.message : e);
      log("session_call_error", null, msg);
      setErrText(msg);
      setReady(true);
    });
  }

  function parseQuery(url) {
    var out = {};
    var qi = url.indexOf("?");
    if (qi < 0) return out;
    var q = url.slice(qi + 1);
    var parts = q.split("&");
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      var ei = p.indexOf("=");
      if (ei < 0) continue;
      var k = p.slice(0, ei);
      var v = p.slice(ei + 1);
      try { out[k] = decodeURIComponent(v); } catch (e) { out[k] = v; }
    }
    return out;
  }

  var body;
  if (errText) {
    body = UI.Column({
      modifier: M.fillMaxSize().background("#F5F6F8").padding(24),
      content: [
        UI.Text({ text: "无法打开批注", style: "titleMedium", fontWeight: "600", color: "#111114" }),
        UI.Spacer({ height: 8 }),
        UI.Text({ text: errText, style: "bodyMedium", color: "#FF612E" })
      ]
    });
  } else if (!ready) {
    body = UI.Column({
      modifier: M.fillMaxSize().background("#F5F6F8").padding(24),
      content: [
        UI.Text({ text: "正在准备截图…", style: "bodyMedium", color: "#7C828C" })
      ]
    });
  } else {
    body = UI.WebView({
      key: "annotator_webview",
      fillMaxSize: true,
      url: ORIGIN,
      javaScriptEnabled: true,
      domStorageEnabled: true,
      supportZoom: false,
      onPageFinished: function (event) {
        log("page_finished", event && event.url ? String(event.url) : null, null);
      },
      onReceivedError: function (event) {
        log("page_error", null, JSON.stringify(event));
      },
      onConsoleMessage: function (event) {
        var msg = event && (event.message !== undefined ? event.message : event);
        log("console", typeof msg === "string" ? msg : JSON.stringify(msg), null);
      },
      onInterceptRequest: function (request) {
        var url = request && typeof request.url === "string" ? request.url : "";
        if (url === ORIGIN) {
          return {
            action: "respond",
            response: {
              mimeType: "text/html",
              encoding: "utf-8",
              statusCode: 200,
              reasonPhrase: "OK",
              text: PAGE.html
            }
          };
        }
        if (url.indexOf("annotator.local") < 0) return { action: "block" };
        return { action: "block" };
      },
      onShouldOverrideUrlLoading: function (request) {
        var url = request && typeof request.url === "string" ? request.url : "";
        if (url.indexOf("annotate-submit://") === 0) {
          var q = parseQuery(url);
          if (url.indexOf("annotate-submit://cancel") === 0) {
            ctx.callTool("annotate:cancel_annotation", { token: PAGE.token }).catch(function () {});
            return { action: "cancel" };
          }
          var dataURL = q.d || "";
          var note = q.note || "";
          ctx.callTool("annotate:submit_annotation", {
            token: PAGE.token,
            dataURL: dataURL,
            note: note,
            width: Number(q.w) || 0,
            height: Number(q.h) || 0,
            shapes: Number(q.n) || 0
          }).then(function (saveResult) {
            log("submitted", JSON.stringify({ urlLen: url.length, dataLen: dataURL.length, save: saveResult }), null);
          }).catch(function (e) {
            log("submit_error", JSON.stringify({ urlLen: url.length, dataLen: dataURL.length }), String(e && e.message ? e.message : e));
          });
          return { action: "cancel" };
        }
        if (url === ORIGIN) return { action: "allow" };
        return { action: "cancel" };
      }
    });
  }

  return UI.Box({
    modifier: M.fillMaxSize().systemBarsPadding(),
    onLoad: initialize,
    content: body
  });
}

exports.default = Annotator;
