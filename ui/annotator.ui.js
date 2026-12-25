// 批注悬浮层：WebView 内用 Canvas 在真实截图上圈画，支持多张截图（宫格）+ 序号排序，导出带标注 JPEG 后经自定义 URL 回传。
var ORIGIN = "https://annotator.local/";
var PAGE = { token: "", html: "", chain: null };

function escapeJsonForScript(v) {
  return JSON.stringify(v)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function buildHtml(init) {
  init = init || {};
  var L = [];
  var autoSend = String(init.source || "") === "ball";
  var subEdit = autoSend
    ? "圈出要点，点「完成」再确认后发送整组"
    : "圈出要点，点「完成」再确认后保存整组";
  var noteHint = autoSend
    ? "补充说明（可选），整组共用一条，会和标注图一起发送到当前对话"
    : "图片保存到本机，说明随工具结果返回";

  L.push("<!doctype html>");
  L.push("<html><head><meta charset=\"utf-8\">");
  L.push("<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no\">");
  L.push("<style>");
  L.push(":root{--bg:#F5F6F8;--card:#FFFFFF;--ink:#111114;--sub:#7C828C;--faint:#A6ABB3;--line:#ECEEF2;--accent:#FF612E;--accent-soft:#FFF1EB;}");
  L.push("*{box-sizing:border-box;-webkit-tap-highlight-color:transparent;}");
  L.push("html,body{margin:0;height:100%;background:var(--bg);overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,\"Segoe UI\",\"PingFang SC\",\"Noto Sans SC\",sans-serif;color:var(--ink);}");
  L.push(".view{position:absolute;inset:0;display:none;flex-direction:column;padding:12px 14px;gap:10px;}");
  L.push(".view.on{display:flex;}");
  // 顶栏
  L.push("header{background:var(--card);border-radius:18px;padding:8px 10px;display:flex;align-items:center;gap:10px;flex:0 0 auto;box-shadow:0 4px 18px rgba(17,20,26,.05);}");
  L.push(".iconbtn{width:36px;height:36px;border:none;border-radius:50%;background:transparent;color:var(--ink);display:flex;align-items:center;justify-content:center;padding:0;flex:0 0 auto;}");
  L.push(".iconbtn:active{background:#F2F3F5;}");
  L.push(".titlewrap{flex:1;min-width:0;display:flex;flex-direction:column;justify-content:center;}");
  L.push(".title{font-size:15px;font-weight:650;line-height:1.2;letter-spacing:.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}");
  L.push(".sub{font-size:11px;color:#8A909A;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}");
  L.push(".done{height:34px;padding:0 14px;border:none;border-radius:999px;background:var(--accent);color:#fff;font-size:13px;font-weight:600;letter-spacing:.02em;flex:0 0 auto;white-space:nowrap;}");
  L.push(".done:active{filter:brightness(.96);}");
  L.push(".done[disabled]{opacity:.6;}");
  // 宫格
  L.push(".grid{flex:1;min-height:0;overflow-y:auto;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;align-content:start;padding:2px 2px 6px;}");
  L.push(".tile{background:var(--card);border-radius:13px;padding:3px 3px 0;position:relative;box-shadow:0 4px 14px rgba(17,20,26,.05);display:flex;flex-direction:column;overflow:hidden;user-select:none;touch-action:pan-y;}");
  L.push(".tile .thumb{display:block;width:100%;height:auto;aspect-ratio:3/4;border-radius:10px;background:#F1F2F5;}");
  L.push(".tile .idx{position:absolute;left:7px;top:7px;min-width:16px;height:16px;padding:0 4px;border-radius:8px;background:rgba(255,255,255,.92);color:#111114;font-size:10px;font-weight:650;display:flex;align-items:center;justify-content:center;box-shadow:0 1px 4px rgba(17,20,26,.12);}");
  L.push(".tile .del{position:absolute;right:5px;top:5px;width:20px;height:20px;border-radius:50%;border:none;background:rgba(255,255,255,.94);color:#111114;font-size:14px;line-height:18px;font-weight:600;display:flex;align-items:center;justify-content:center;padding:0;box-shadow:0 1px 4px rgba(17,20,26,.14);}");
  L.push(".tile .del:active{background:#F1F2F4;}");
  L.push(".tile .meta{font-size:10px;color:var(--sub);padding:4px 4px 6px;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}");
  L.push(".tile.add{border:1.5px dashed #D2D6DD;background:rgba(255,255,255,.55);box-shadow:none;align-items:center;justify-content:center;gap:6px;min-height:118px;color:var(--sub);font-size:11px;font-family:inherit;padding:8px;}");
  L.push(".tile.add:active{background:rgba(255,255,255,.85);}");
  L.push(".tile.add.busy{color:var(--faint);}");
  L.push(".tile .addIc{width:24px;height:24px;border-radius:50%;border:1.5px solid #C9CED6;display:flex;align-items:center;justify-content:center;font-size:16px;line-height:1;color:#8A909A;}");
  L.push(".spin{width:22px;height:22px;border-radius:50%;border:2px solid #E3E6EA;border-top-color:var(--accent);animation:sp .8s linear infinite;}");
  L.push("@keyframes sp{to{transform:rotate(360deg)}}");
  L.push(".tile.lifting{transform:scale(1.04);box-shadow:0 14px 34px rgba(17,20,26,.18);z-index:5;position:relative;opacity:.96;}");
  // 编辑
  L.push("#stage{position:relative;flex:1;min-height:0;display:flex;align-items:center;justify-content:center;padding:0 0 16px;}");
  L.push(".shot-card{background:var(--card);border-radius:18px;padding:5px;box-shadow:0 12px 32px rgba(17,20,26,.10);display:flex;align-items:center;justify-content:center;max-width:100%;max-height:100%;}");
  L.push("#c{display:block;border-radius:13px;touch-action:none;background:#fff;}");
  L.push("#hint{position:absolute;left:0;right:0;bottom:0;text-align:center;font-size:11px;color:#9AA0A8;letter-spacing:.01em;pointer-events:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}");
  L.push("footer{display:flex;flex-direction:column;gap:8px;flex:0 0 auto;}");
  L.push(".note-card{background:var(--card);border-radius:14px;padding:7px 12px;box-shadow:0 4px 18px rgba(17,20,26,.04);}");
  L.push("#note{width:100%;border:none;outline:none;resize:none;background:transparent;font-family:inherit;font-size:13px;line-height:20px;color:var(--ink);min-height:40px;max-height:100px;height:40px;padding:0;margin:0;display:block;overflow-y:auto;white-space:pre-wrap;}");
  L.push("#note::placeholder{color:#A6ABB3;}");
  L.push(".toolbar{background:var(--card);border-radius:18px;padding:7px 8px;display:flex;align-items:center;box-shadow:0 6px 22px rgba(17,20,26,.06);}");
  L.push(".tools{display:flex;align-items:center;gap:2px;flex:0 1 auto;min-width:0;}");
  L.push(".tool{width:34px;height:34px;border:none;border-radius:11px;background:transparent;color:#15171A;display:flex;align-items:center;justify-content:center;padding:0;flex:0 0 auto;}");
  L.push(".tool.active{background:var(--accent-soft);color:var(--accent);}");
  L.push(".tool:active{background:#F1F2F4;}");
  L.push(".tool.active:active{background:var(--accent-soft);}");
  L.push(".sep{width:1px;height:20px;background:var(--line);margin:0 4px;flex:0 0 auto;}");
  L.push(".colors{display:flex;align-items:center;flex:0 0 auto;margin-left:auto;}");
  L.push(".dot{width:16px;height:16px;border-radius:50%;border:2px solid #fff;padding:0;box-shadow:0 0 0 1px #E3E6EA;margin:2px 3px;}");
  L.push(".dot.active{box-shadow:0 0 0 2px #111114;}");
  L.push("#toast{position:absolute;left:50%;bottom:96px;transform:translate(-50%,8px);background:rgba(17,20,26,.9);color:#fff;font-size:12px;padding:8px 14px;border-radius:999px;opacity:0;pointer-events:none;transition:opacity .18s,transform .18s;white-space:nowrap;max-width:320px;overflow:hidden;text-overflow:ellipsis;z-index:20;}");
  L.push("#toast.show{opacity:1;transform:translate(-50%,0);}");
  L.push("#loading{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:var(--bg);font-size:13px;color:#7C828C;}");
  L.push("</style></head><body>");

  // 宫格页
  L.push("<div class=\"view\" id=\"gridView\">");
  L.push("  <header>");
  L.push("    <button class=\"iconbtn\" id=\"cancelAll\" aria-label=\"取消整组\">");
  L.push("      <svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M6 6l12 12M18 6L6 18\"/></svg>");
  L.push("    </button>");
  L.push("    <div class=\"titlewrap\">");
  L.push("      <div class=\"title\" id=\"gridTitle\">批注</div>");
  L.push("      <div class=\"sub\">点图片进入编辑 · 长按拖动排序</div>");
  L.push("    </div>");
  L.push("    <button class=\"done\" id=\"gridDone\">完成</button>");
  L.push("  </header>");
  L.push("  <div class=\"grid\" id=\"grid\"></div>");
  L.push("</div>");

  // 编辑页
  L.push("<div class=\"view\" id=\"editView\">");
  L.push("  <header>");
  L.push("    <button class=\"iconbtn\" id=\"toGrid\" aria-label=\"收起回宫格\">");
  L.push("      <svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"4\" y=\"4\" width=\"7\" height=\"7\" rx=\"2\"/><rect x=\"13\" y=\"4\" width=\"7\" height=\"7\" rx=\"2\"/><rect x=\"4\" y=\"13\" width=\"7\" height=\"7\" rx=\"2\"/><rect x=\"13\" y=\"13\" width=\"7\" height=\"7\" rx=\"2\"/></svg>");
  L.push("    </button>");
  L.push("    <div class=\"titlewrap\">");
  L.push("      <div class=\"title\" id=\"editTitle\"></div>");
  L.push("      <div class=\"sub\">" + subEdit + "</div>");
  L.push("    </div>");
  L.push("    <button class=\"done\" id=\"editDone\">完成</button>");
  L.push("  </header>");
  L.push("  <div id=\"stage\">");
  L.push("    <div class=\"shot-card\"><canvas id=\"c\"></canvas></div>");
  L.push("    <div id=\"hint\">自由圈画重点 · 可撤销或清空</div>");
  L.push("  </div>");
  L.push("  <footer>");
  L.push("    <div class=\"note-card\"><textarea id=\"note\" maxlength=\"400\" placeholder=\"" + noteHint + "\"></textarea></div>");
  L.push("    <div class=\"toolbar\">");
  L.push("      <div class=\"tools\">");
  L.push("        <button class=\"tool active\" data-tool=\"pen\" aria-label=\"画笔\">");
  L.push("          <svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 20l4-1 10.5-10.5a1.8 1.8 0 0 0 0-2.6l-.4-.4a1.8 1.8 0 0 0-2.6 0L5 16l-4 4z\"/><path d=\"M13.5 6.5l4 4\"/></svg>");
  L.push("        </button>");
  L.push("        <button class=\"tool\" data-tool=\"rect\" aria-label=\"矩形\">");
  L.push("          <svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"4\" y=\"6\" width=\"16\" height=\"12\" rx=\"2.5\"/></svg>");
  L.push("        </button>");
  L.push("        <button class=\"tool\" data-tool=\"arrow\" aria-label=\"箭头\">");
  L.push("          <svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M5 19L19 5\"/><path d=\"M11 5h8v8\"/></svg>");
  L.push("        </button>");
  L.push("        <button class=\"tool\" data-tool=\"num\" id=\"tool-num\" aria-label=\"排序\">");
  L.push("          <svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"8.6\"/><text x=\"12\" y=\"16.1\" text-anchor=\"middle\" font-size=\"10.5\" font-weight=\"700\" fill=\"currentColor\" stroke=\"none\" font-family=\"-apple-system,system-ui,sans-serif\">1</text></svg>");
  L.push("        </button>");
  L.push("        <button class=\"tool\" data-tool=\"undo\" aria-label=\"撤销\">");
  L.push("          <svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M9 7L4 12l5 5\"/><path d=\"M4 12h9a6 6 0 0 1 6 6\"/></svg>");
  L.push("        </button>");
  L.push("        <button class=\"tool\" data-tool=\"clear\" aria-label=\"清空\">");
  L.push("          <svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 7h16\"/><path d=\"M9 7V5h6v2\"/><path d=\"M6.5 7l1 12h9l1-12\"/><path d=\"M10 11v5M14 11v5\"/></svg>");
  L.push("        </button>");
  L.push("      </div>");
  L.push("      <div class=\"sep\"></div>");
  L.push("      <div class=\"colors\">");
  L.push("        <button class=\"dot active\" data-color=\"#FF612E\" style=\"background:#FF612E\" aria-label=\"橙色\"></button>");
  L.push("        <button class=\"dot\" data-color=\"#111114\" style=\"background:#111114\" aria-label=\"黑色\"></button>");
  L.push("        <button class=\"dot\" data-color=\"#2F80ED\" style=\"background:#2F80ED\" aria-label=\"蓝色\"></button>");
  L.push("        <button class=\"dot\" data-color=\"#27AE60\" style=\"background:#27AE60\" aria-label=\"绿色\"></button>");
  L.push("      </div>");
  L.push("    </div>");
  L.push("  </footer>");
  L.push("</div>");
  L.push("<div id=\"toast\"></div>");
  L.push("<div id=\"loading\">正在载入截图…</div>");

  // ---------------- 页面脚本（只用双引号字符串，避免和外层单引号冲突） ----------------
  L.push("<script>");
  L.push("var INIT = " + escapeJsonForScript(init) + ";");
  L.push("var TOKEN = String(INIT.token || \"\");");
  L.push("var SOURCE = String(INIT.source || \"image\");");
  L.push("var AUTO_SEND = SOURCE === \"ball\";");
  L.push("var ALLOW_ADD = !!INIT.allowAdd;");
  L.push("var IDLE_MS = Number(INIT.idleMs) || 180000;");
  L.push("var HARD_MS = Number(INIT.hardMs) || 600000;");
  L.push("var PAGE_START = Date.now();");
  L.push("var lastActive = Date.now();");
  L.push("var subLocked = \"\";");
  L.push("var CIRCLED = \"①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳\".split(\"\");");
  L.push("var shots = [];");
  L.push("var currentId = null;");
  L.push("var tool = \"pen\";");
  L.push("var color = \"#FF612E\";");
  L.push("var draft = null;");
  L.push("var selected = null;");
  L.push("var draggingNum = null;");
  L.push("var exporting = false;");
  L.push("var suppressClick = false;");
  L.push("var loadedCount = 0;");
  L.push("var totalShots = Array.isArray(INIT.shots) ? INIT.shots.length : 0;");
  L.push("var gridView = document.getElementById(\"gridView\");");
  L.push("var editView = document.getElementById(\"editView\");");
  L.push("var gridEl = document.getElementById(\"grid\");");
  L.push("var c = document.getElementById(\"c\");");
  L.push("var c2d = c.getContext(\"2d\");");
  L.push("var hintEl = document.getElementById(\"hint\");");
  L.push("var editTitle = document.getElementById(\"editTitle\");");
  L.push("var noteEl = document.getElementById(\"note\");");
  L.push("var toastEl = document.getElementById(\"toast\");");
  L.push("var gridDone = document.getElementById(\"gridDone\");");
  L.push("var editDone = document.getElementById(\"editDone\");");
  L.push("var subEls = document.querySelectorAll(\".sub\");");
  L.push("function markActive(){ lastActive = Date.now(); }");

  L.push("function toast(msg){ toastEl.textContent = msg; toastEl.className = \"show\"; clearTimeout(toast._t); toast._t = setTimeout(function(){ toastEl.className = \"\"; }, 1800); }");
  L.push("function curShot(){ for (var i = 0; i < shots.length; i++) if (shots[i].id === currentId) return shots[i]; return null; }");
  L.push("function renumber(){ var n = 0; for (var i = 0; i < shots.length; i++){ var arr = shots[i].shapes; for (var j = 0; j < arr.length; j++){ if (arr[j].tool === \"num\") arr[j]._n = ++n; } } }");
  L.push("function cleanShapes(arr){ var out = []; for (var i = 0; i < arr.length; i++){ var s = arr[i]; var cp = {}; for (var k in s){ if (k === \"_n\") continue; cp[k] = s[k]; } out.push(cp); } return out; }");
  L.push("function numRFor(shot){ return Math.max(8, Math.round(Math.min(shot.w, shot.h) * 0.05)); }");
  L.push("function lwFor(shot){ return Math.max(8, Math.round(Math.min(shot.w, shot.h) * 0.012)); }");
  L.push("function bubblePos(sh, r){ return { x: sh.cx + r * 1.05, y: sh.cy - r * 1.05, r: r * 0.62 }; }");

  L.push("function drawStrokeShape(g, sh){");
  L.push("  g.save(); g.strokeStyle = sh.color; g.fillStyle = sh.color; g.lineWidth = sh.lw; g.lineCap = \"round\"; g.lineJoin = \"round\";");
  L.push("  if (sh.tool === \"pen\"){");
  L.push("    var pts = sh.points || [];");
  L.push("    if (pts.length){");
  L.push("      g.beginPath(); g.moveTo(pts[0].x, pts[0].y);");
  L.push("      for (var i = 1; i < pts.length; i++){ var p0 = pts[i - 1], p1 = pts[i]; g.quadraticCurveTo(p0.x, p0.y, (p0.x + p1.x) / 2, (p0.y + p1.y) / 2); }");
  L.push("      var last = pts[pts.length - 1]; g.lineTo(last.x, last.y); g.stroke();");
  L.push("    }");
  L.push("  } else if (sh.tool === \"rect\"){");
  L.push("    g.strokeRect(Math.min(sh.x1, sh.x2), Math.min(sh.y1, sh.y2), Math.abs(sh.x2 - sh.x1), Math.abs(sh.y2 - sh.y1));");
  L.push("  } else if (sh.tool === \"arrow\"){");
  L.push("    var ang = Math.atan2(sh.y2 - sh.y1, sh.x2 - sh.x1); var len = sh.lw * 3.6;");
  L.push("    g.beginPath(); g.moveTo(sh.x1, sh.y1); g.lineTo(sh.x2, sh.y2); g.stroke();");
  L.push("    g.beginPath(); g.moveTo(sh.x2, sh.y2);");
  L.push("    g.lineTo(sh.x2 - len * Math.cos(ang - 0.44), sh.y2 - len * Math.sin(ang - 0.44));");
  L.push("    g.lineTo(sh.x2 - len * Math.cos(ang + 0.44), sh.y2 - len * Math.sin(ang + 0.44));");
  L.push("    g.closePath(); g.fill();");
  L.push("  }");
  L.push("  g.restore();");
  L.push("}");

  L.push("function drawBadge(g, sh, isSel, r){");
  L.push("  g.save();");
  L.push("  g.shadowColor = \"rgba(17,20,26,.28)\"; g.shadowBlur = r * 0.55; g.shadowOffsetY = r * 0.14;");
  L.push("  g.fillStyle = \"#FF612E\"; g.beginPath(); g.arc(sh.cx, sh.cy, r, 0, Math.PI * 2); g.fill();");
  L.push("  g.restore();");
  L.push("  g.save();");
  L.push("  g.strokeStyle = \"#FFFFFF\"; g.lineWidth = r * 0.16; g.beginPath(); g.arc(sh.cx, sh.cy, r, 0, Math.PI * 2); g.stroke();");
  L.push("  g.fillStyle = \"#FFFFFF\"; g.textAlign = \"center\"; g.textBaseline = \"middle\";");
  L.push("  g.font = \"700 \" + Math.round(r * 1.2) + \"px -apple-system, system-ui, sans-serif\";");
  L.push("  g.fillText(String(sh._n || 1), sh.cx, sh.cy + r * 0.06);");
  L.push("  if (isSel){");
  L.push("    g.strokeStyle = \"#111114\"; g.lineWidth = r * 0.1; g.beginPath(); g.arc(sh.cx, sh.cy, r * 1.32, 0, Math.PI * 2); g.stroke();");
  L.push("    var b = bubblePos(sh, r);");
  L.push("    g.beginPath(); g.arc(b.x, b.y, b.r, 0, Math.PI * 2); g.fillStyle = \"#111114\"; g.fill();");
  L.push("    g.strokeStyle = \"#FFFFFF\"; g.lineWidth = r * 0.12; g.beginPath(); g.arc(b.x, b.y, b.r, 0, Math.PI * 2); g.stroke();");
  L.push("    g.strokeStyle = \"#FFFFFF\"; g.lineWidth = Math.max(3, r * 0.16); g.lineCap = \"round\";");
  L.push("    var q = b.r * 0.42;");
  L.push("    g.beginPath(); g.moveTo(b.x - q, b.y - q); g.lineTo(b.x + q, b.y + q); g.moveTo(b.x + q, b.y - q); g.lineTo(b.x - q, b.y + q); g.stroke();");
  L.push("  }");
  L.push("  g.restore();");
  L.push("}");

  L.push("function drawAnnotations(g, shot, selShape){");
  L.push("  var r = numRFor(shot);");
  L.push("  for (var i = 0; i < shot.shapes.length; i++){");
  L.push("    var sh = shot.shapes[i];");
  L.push("    if (sh.tool === \"num\"){ if (sh !== selShape) drawBadge(g, sh, false, r); }");
  L.push("    else drawStrokeShape(g, sh);");
  L.push("  }");
  L.push("  if (selShape && shot.shapes.indexOf(selShape) >= 0 && selShape.tool === \"num\") drawBadge(g, selShape, true, r);");
  L.push("}");

  // 宫格缩略图：3:4 封面裁切
  L.push("function drawCover(g, shot, dw, dh){");
  L.push("  g.clearRect(0, 0, dw, dh);");
  L.push("  g.save();");
  L.push("  g.beginPath(); g.rect(0, 0, dw, dh); g.clip();");
  L.push("  var s = Math.max(dw / shot.w, dh / shot.h);");
  L.push("  g.translate((dw - shot.w * s) / 2, (dh - shot.h * s) / 2);");
  L.push("  g.scale(s, s);");
  L.push("  g.drawImage(shot.img, 0, 0, shot.w, shot.h);");
  L.push("  drawAnnotations(g, shot, null);");
  L.push("  g.restore();");
  L.push("}");

  // 编辑画布
  L.push("function fitEdit(){");
  L.push("  var shot = curShot(); if (!shot || !shot.w) return;");
  L.push("  var stage = document.getElementById(\"stage\");");
  L.push("  var maxW = Math.max(40, stage.clientWidth - 10);");
  L.push("  var maxH = Math.max(40, stage.clientHeight - 26);");
  L.push("  var s = Math.min(maxW / shot.w, maxH / shot.h);");
  L.push("  c.style.width = Math.round(shot.w * s) + \"px\";");
  L.push("  c.style.height = Math.round(shot.h * s) + \"px\";");
  L.push("}");
  L.push("function renderEdit(){");
  L.push("  var shot = curShot(); if (!shot || !shot.img) return;");
  L.push("  renumber();");
  L.push("  if (c.width !== shot.w) c.width = shot.w;");
  L.push("  if (c.height !== shot.h) c.height = shot.h;");
  L.push("  c2d.clearRect(0, 0, shot.w, shot.h);");
  L.push("  c2d.save();");
  L.push("  c2d.drawImage(shot.img, 0, 0, shot.w, shot.h);");
  L.push("  drawAnnotations(c2d, shot, (selected && selected.tool === \"num\") ? selected : null);");
  L.push("  if (draft && draft.tool && draft.tool !== \"num\") drawStrokeShape(c2d, draft);");
  L.push("  c2d.restore();");
  L.push("  var idx = -1; for (var i = 0; i < shots.length; i++) if (shots[i].id === shot.id) idx = i;");
  L.push("  editTitle.textContent = \"第 \" + (idx + 1) + \" 张 / 共 \" + shots.length + \" 张\";");
  L.push("}");
  L.push("function afterChange(){ renumber(); renderEdit(); scheduleDraft(); markActive(); }");

  // 草稿
  L.push("var draftTimer = null;");
  L.push("function serializeDraft(){");
  L.push("  var arr = [];");
  L.push("  for (var i = 0; i < shots.length; i++) arr.push({ id: shots[i].id, shapes: cleanShapes(shots[i].shapes) });");
  L.push("  return { note: noteEl.value || \"\", shots: arr };");
  L.push("}");
  L.push("function flushDraftNow(){");
  L.push("  if (draftTimer){ clearTimeout(draftTimer); draftTimer = null; }");
  L.push("  try { console.log(\"ADRAFT:\" + JSON.stringify(serializeDraft())); } catch (e) {}");
  L.push("}");
  L.push("function scheduleDraft(){");
  L.push("  if (draftTimer) return;");
  L.push("  draftTimer = setTimeout(function(){ draftTimer = null; try { console.log(\"ADRAFT:\" + JSON.stringify(serializeDraft())); } catch (e) {} }, 900);");
  L.push("}");

  // 编辑画布指针
  L.push("function pt(e){ var r = c.getBoundingClientRect(); var shot = curShot(); return { x: (e.clientX - r.left) / Math.max(1, r.width) * shot.w, y: (e.clientY - r.top) / Math.max(1, r.height) * shot.h }; }");
  L.push("c.addEventListener(\"pointerdown\", function(e){");
  L.push("  if (exporting) return;");
  L.push("  if (e.pointerType === \"mouse\" && e.button !== 0) return;");
  L.push("  e.preventDefault(); markActive();");
  L.push("  var shot = curShot(); if (!shot || !shot.img) return;");
  L.push("  var p = pt(e); var r = numRFor(shot);");
  L.push("  if (tool === \"num\"){");
  L.push("    if (selected && selected.tool === \"num\" && shot.shapes.indexOf(selected) >= 0){");
  L.push("      var b = bubblePos(selected, r);");
  L.push("      if (Math.hypot(p.x - b.x, p.y - b.y) <= b.r * 1.4){");
  L.push("        shot.shapes.splice(shot.shapes.indexOf(selected), 1); selected = null; afterChange(); return;");
  L.push("      }");
  L.push("    }");
  L.push("    var hit = null;");
  L.push("    for (var i = shot.shapes.length - 1; i >= 0; i--){ var s0 = shot.shapes[i]; if (s0.tool === \"num\" && Math.hypot(p.x - s0.cx, p.y - s0.cy) <= r * 2.0){ hit = s0; break; } }");
  L.push("    if (hit){ selected = hit; draggingNum = hit; try { c.setPointerCapture(e.pointerId); } catch (err) {} }");
  L.push("    else { selected = null; }");
  L.push("    renderEdit();");
  L.push("    return;");
  L.push("  }");
  L.push("  var sh = { tool: tool, color: color, lw: lwFor(shot), pointerId: e.pointerId };");
  L.push("  if (tool === \"pen\") sh.points = [p]; else { sh.x1 = p.x; sh.y1 = p.y; sh.x2 = p.x; sh.y2 = p.y; }");
  L.push("  draft = sh;");
  L.push("  try { c.setPointerCapture(e.pointerId); } catch (err2) {}");
  L.push("  renderEdit();");
  L.push("});");
  L.push("c.addEventListener(\"pointermove\", function(e){");
  L.push("  var shot = curShot(); if (!shot) return;");
  L.push("  if (draggingNum){");
  L.push("    var p = pt(e); var pad = numRFor(shot) * 1.25;");
  L.push("    draggingNum.cx = Math.max(pad, Math.min(shot.w - pad, p.x));");
  L.push("    draggingNum.cy = Math.max(pad, Math.min(shot.h - pad, p.y));");
  L.push("    markActive(); renderEdit(); return;");
  L.push("  }");
  L.push("  if (!draft || e.pointerId !== draft.pointerId) return;");
  L.push("  var q = pt(e);");
  L.push("  if (draft.tool === \"pen\"){ var pts = draft.points; var last = pts[pts.length - 1]; if (Math.hypot(last.x - q.x, last.y - q.y) >= 4) pts.push(q); }");
  L.push("  else { draft.x2 = q.x; draft.y2 = q.y; }");
  L.push("  renderEdit();");
  L.push("});");
  L.push("function endPointer(e){");
  L.push("  var shot = curShot(); if (!shot) return;");
  L.push("  if (draggingNum){ draggingNum = null; afterChange(); return; }");
  L.push("  if (!draft) return;");
  L.push("  if (e.pointerId !== undefined && e.pointerId !== draft.pointerId) return;");
  L.push("  var s = draft; draft = null;");
  L.push("  var valid = s.tool === \"pen\" ? (s.points && s.points.length >= 1) : (Math.abs(s.x2 - s.x1) > 18 || Math.abs(s.y2 - s.y1) > 18);");
  L.push("  if (valid) shot.shapes.push(s);");
  L.push("  afterChange();");
  L.push("}");
  L.push("c.addEventListener(\"pointerup\", endPointer);");
  L.push("c.addEventListener(\"pointercancel\", endPointer);");

  // 工具栏
  L.push("var HINTS = { pen: \"自由圈画重点 · 可撤销或清空\", rect: \"框出问题区域 · 可撤销或清空\", arrow: \"指向具体位置 · 可撤销或清空\", num: \"点「排序」加下一个序号 · 拖序号移位 · 点序号可删除\" };");
  L.push("function setTool(t){");
  L.push("  tool = t;");
  L.push("  var btns = document.querySelectorAll(\"[data-tool]\");");
  L.push("  for (var i = 0; i < btns.length; i++) btns[i].className = \"tool\" + (btns[i].getAttribute(\"data-tool\") === t ? \" active\" : \"\");");
  L.push("  var dots = document.querySelectorAll(\".dot\");");
  L.push("  for (var j = 0; j < dots.length; j++){ dots[j].style.opacity = (t === \"num\") ? \".35\" : \"1\"; dots[j].style.pointerEvents = (t === \"num\") ? \"none\" : \"auto\"; }");
  L.push("  hintEl.textContent = HINTS[t] || \"\";");
  L.push("  if (t !== \"num\") selected = null;");
  L.push("  renderEdit();");
  L.push("}");
  L.push("function addNum(){");
  L.push("  var shot = curShot(); if (!shot) return;");
  L.push("  var R = numRFor(shot);");
  L.push("  var cx = shot.w / 2, cy = shot.h / 2;");
  L.push("  var step = R * 2.1, k = 0;");
  L.push("  while (k < 14){");
  L.push("    var busy = false;");
  L.push("    for (var i = 0; i < shot.shapes.length; i++){ var s = shot.shapes[i]; if (s.tool === \"num\" && Math.hypot(s.cx - cx, s.cy - cy) < R * 2.0){ busy = true; break; } }");
  L.push("    if (!busy) break;");
  L.push("    k++;");
  L.push("    var ring = Math.ceil(k / 2); var sign = (k % 2 === 1) ? 1 : -1;");
  L.push("    cx = shot.w / 2 + sign * step * ring * 0.78;");
  L.push("    cy = shot.h / 2 + step * ring * 0.78;");
  L.push("  }");
  L.push("  var pad = R * 1.5;");
  L.push("  cx = Math.max(pad, Math.min(shot.w - pad, cx));");
  L.push("  cy = Math.max(pad, Math.min(shot.h - pad, cy));");
  L.push("  var sh = { tool: \"num\", cx: cx, cy: cy };");
  L.push("  shot.shapes.push(sh);");
  L.push("  selected = sh;");
  L.push("  afterChange();");
  L.push("}");
  L.push("var toolBtns = document.querySelectorAll(\"[data-tool]\");");
  L.push("for (var ti = 0; ti < toolBtns.length; ti++){");
  L.push("  (function(btn){");
  L.push("    btn.addEventListener(\"click\", function(){");
  L.push("      if (exporting) return;");
  L.push("      markActive();");
  L.push("      var t = btn.getAttribute(\"data-tool\");");
  L.push("      var shot = curShot();");
  L.push("      if (t === \"undo\"){ if (shot && shot.shapes.length){ var pp = shot.shapes.pop(); if (pp === selected) selected = null; afterChange(); } return; }");
  L.push("      if (t === \"clear\"){ if (shot && shot.shapes.length){ shot.shapes = []; selected = null; afterChange(); toast(\"已清空本张标注\"); } return; }");
  L.push("      if (t === \"num\"){ if (tool !== \"num\"){ setTool(\"num\"); addNum(); } else { addNum(); } return; }");
  L.push("      setTool(t);");
  L.push("    });");
  L.push("  })(toolBtns[ti]);");
  L.push("}");
  L.push("var dotEls = document.querySelectorAll(\".dot\");");
  L.push("for (var di = 0; di < dotEls.length; di++){");
  L.push("  (function(d){");
  L.push("    d.addEventListener(\"click\", function(){");
  L.push("      color = d.getAttribute(\"data-color\");");
  L.push("      for (var k = 0; k < dotEls.length; k++) dotEls[k].className = \"dot\" + (dotEls[k] === d ? \" active\" : \"\");");
  L.push("    });");
  L.push("  })(dotEls[di]);");
  L.push("}");

  // 说明输入
  L.push("function growNote(){ noteEl.style.height = \"auto\"; noteEl.style.height = Math.max(40, Math.min(100, noteEl.scrollHeight)) + \"px\"; }");
  L.push("noteEl.addEventListener(\"input\", function(){ markActive(); growNote(); scheduleDraft(); });");
  L.push("document.addEventListener(\"pointerdown\", markActive, true);");

  // 宫格
  L.push("function metaText(shot){");
  L.push("  var nums = [], other = 0;");
  L.push("  for (var i = 0; i < shot.shapes.length; i++){ var s = shot.shapes[i]; if (s.tool === \"num\") nums.push(CIRCLED[s._n - 1] || String(s._n)); else other++; }");
  L.push("  if (!shot.shapes.length) return \"未标注\";");
  L.push("  if (nums.length && other) return nums.join(\"\") + \" · \" + other + \" 笔\";");
  L.push("  if (nums.length) return \"序号 \" + nums.join(\"\");");
  L.push("  return other + \" 处圈画\";");
  L.push("}");
  L.push("function showView(v){");
  L.push("  gridView.className = \"view\" + (v === \"grid\" ? \" on\" : \"\");");
  L.push("  editView.className = \"view\" + (v === \"edit\" ? \" on\" : \"\");");
  L.push("  document.getElementById(\"loading\").style.display = \"none\";");
  L.push("  if (v === \"grid\") renderGrid();");
  L.push("}");
  L.push("function openEdit(id){");
  L.push("  currentId = id; selected = null; draft = null;");
  L.push("  showView(\"edit\");");
  L.push("  setTimeout(function(){ fitEdit(); renderEdit(); }, 30);");
  L.push("}");
  L.push("function removeShot(id){");
  L.push("  if (shots.length <= 1){ toast(\"至少保留一张截图\"); return; }");
  L.push("  var next = []; for (var i = 0; i < shots.length; i++) if (shots[i].id !== id) next.push(shots[i]);");
  L.push("  shots = next; if (currentId === id) currentId = shots[0].id;");
  L.push("  markActive(); afterChange(); renderGrid(); flushDraftNow();");
  L.push("  try { console.log(\"ADEL:\" + id); } catch (e) {}");
  L.push("  toast(\"已移除该截图 · 其余序号自动重排\");");
  L.push("}");
  L.push("function makeAddTile(){");
  L.push("  var add = document.createElement(\"button\");");
  L.push("  add.className = \"tile add\"; add.id = \"addTile\";");
  L.push("  var ic = document.createElement(\"span\"); ic.className = \"addIc\"; ic.textContent = \"＋\";");
  L.push("  var tx = document.createElement(\"span\"); tx.textContent = \"继续截图\";");
  L.push("  add.appendChild(ic); add.appendChild(tx);");
  L.push("  add.addEventListener(\"click\", addShotClick);");
  L.push("  return add;");
  L.push("}");
  L.push("function renderGrid(){");
  L.push("  renumber();");
  L.push("  gridEl.innerHTML = \"\";");
  L.push("  document.getElementById(\"gridTitle\").textContent = \"批注 \" + shots.length + \" 张\";");
  L.push("  for (var i = 0; i < shots.length; i++){");
  L.push("    (function(shot, idx){");
  L.push("      var tile = document.createElement(\"div\"); tile.className = \"tile\"; tile.setAttribute(\"data-id\", shot.id);");
  L.push("      var cv = document.createElement(\"canvas\"); cv.className = \"thumb\"; cv.width = 300; cv.height = 400;");
  L.push("      var g = cv.getContext(\"2d\"); drawCover(g, shot, 300, 400);");
  L.push("      tile.appendChild(cv);");
  L.push("      var chip = document.createElement(\"span\"); chip.className = \"idx\"; chip.textContent = String(idx + 1); tile.appendChild(chip);");
  L.push("      var del = document.createElement(\"button\"); del.className = \"del\"; del.textContent = \"×\"; del.setAttribute(\"aria-label\", \"移除这张\");");
  L.push("      del.addEventListener(\"click\", function(ev){ ev.stopPropagation(); removeShot(shot.id); });");
  L.push("      tile.appendChild(del);");
  L.push("      var meta = document.createElement(\"div\"); meta.className = \"meta\"; meta.textContent = metaText(shot); tile.appendChild(meta);");
  L.push("      tile.addEventListener(\"click\", function(){ if (!suppressClick) openEdit(shot.id); });");
  L.push("      tile.addEventListener(\"pointerdown\", function(ev){ onTileDown(ev, tile); });");
  L.push("      gridEl.appendChild(tile);");
  L.push("    })(shots[i], i);");
  L.push("  }");
  L.push("  if (ALLOW_ADD) gridEl.appendChild(makeAddTile());");
  L.push("}");
  L.push("function onTileDown(e, tile){");
  L.push("  if (e.target && e.target.className === \"del\") return;");
  L.push("  var sx = e.clientX, sy = e.clientY, started = false;");
  L.push("  var timer = setTimeout(function(){ started = true; suppressClick = true; tile.style.touchAction = \"none\"; tile.className = tile.className + \" lifting\"; }, 300);");
  L.push("  function cleanup(){ clearTimeout(timer); document.removeEventListener(\"pointermove\", mv); document.removeEventListener(\"pointerup\", up); document.removeEventListener(\"pointercancel\", up); }");
  L.push("  function mv(ev){");
  L.push("    if (!started){ if (Math.hypot(ev.clientX - sx, ev.clientY - sy) > 12) cleanup(); return; }");
  L.push("    var el = document.elementFromPoint(ev.clientX, ev.clientY);");
  L.push("    var target = null;");
  L.push("    while (el && el !== document.body){ if (el.className && String(el.className).indexOf(\"tile\") >= 0 && String(el.className).indexOf(\"add\") < 0){ target = el; break; } el = el.parentElement; }");
  L.push("    if (target && target !== tile && target.parentElement === gridEl){");
  L.push("      var tiles = gridEl.querySelectorAll(\".tile\");");
  L.push("      var list = []; for (var i = 0; i < tiles.length; i++) if (String(tiles[i].className).indexOf(\"add\") < 0) list.push(tiles[i]);");
  L.push("      var ti2 = list.indexOf(tile), gi = list.indexOf(target);");
  L.push("      if (gi >= 0){ if (ti2 < gi) gridEl.insertBefore(tile, target.nextSibling); else gridEl.insertBefore(tile, target); }");
  L.push("    }");
  L.push("  }");
  L.push("  function up(){");
  L.push("    cleanup();");
  L.push("    if (!started) return;");
  L.push("    var tiles2 = gridEl.querySelectorAll(\".tile\");");
  L.push("    var ids = [];");
  L.push("    for (var i = 0; i < tiles2.length; i++){ if (String(tiles2[i].className).indexOf(\"add\") >= 0) continue; ids.push(tiles2[i].getAttribute(\"data-id\")); }");
  L.push("    var next = [];");
  L.push("    for (var k = 0; k < ids.length; k++){ for (var j = 0; j < shots.length; j++){ if (shots[j].id === ids[k]){ next.push(shots[j]); break; } } }");
  L.push("    if (next.length === shots.length) shots = next;");
  L.push("    markActive(); afterChange(); renderGrid(); flushDraftNow();");
  L.push("    toast(\"顺序已调整 · 序号自动重排\");");
  L.push("    setTimeout(function(){ suppressClick = false; }, 80);");
  L.push("  }");
  L.push("  document.addEventListener(\"pointermove\", mv);");
  L.push("  document.addEventListener(\"pointerup\", up);");
  L.push("  document.addEventListener(\"pointercancel\", up);");
  L.push("}");

  // 继续截图：收起批注层（交给宿主隐藏窗口并亮出悬浮球），用户切到目标界面后点悬浮球再截一张
  L.push("function addShotClick(){");
  L.push("  if (exporting) return;");
  L.push("  var add = document.getElementById(\"addTile\");");
  L.push("  if (!add || add.getAttribute(\"data-busy\")) return;");
  L.push("  add.setAttribute(\"data-busy\", \"1\");");
  L.push("  add.className = \"tile add busy\";");
  L.push("  while (add.firstChild) add.removeChild(add.firstChild);");
  L.push("  var sp = document.createElement(\"div\"); sp.className = \"spin\"; add.appendChild(sp);");
  L.push("  var tx = document.createElement(\"span\"); tx.textContent = \"收起中…\"; add.appendChild(tx);");
  L.push("  markActive();");
  L.push("  flushDraftNow();");
  L.push("  setTimeout(function(){ location.href = \"annotate-action://collapse?k=\" + Date.now(); }, 90);");
  L.push("}");
  // 批注层被收起后又重新显示（已经截好新图）：通知宿主重新拉取会话并重载页面
  L.push("var __wasHidden = false;");
  L.push("var __visSent = false;");
  L.push("function __notifyVisible(){");
  L.push("  if (__visSent) return;");
  L.push("  __visSent = true;");
  L.push("  try { console.log(\"AVISIBLE\"); } catch (e) {}");
  L.push("  setTimeout(function(){ __visSent = false; }, 1200);");
  L.push("}");
  L.push("function __checkVis(){");
  L.push("  if (document.visibilityState !== \"visible\" || !document.hasFocus()){ __wasHidden = true; return; }");
  L.push("  if (__wasHidden){ __wasHidden = false; __notifyVisible(); }");
  L.push("}");
  L.push("window.addEventListener(\"blur\", function(){ __wasHidden = true; });");
  L.push("document.addEventListener(\"visibilitychange\", __checkVis);");
  L.push("window.addEventListener(\"focus\", __checkVis);");
  L.push("window.addEventListener(\"pageshow\", __checkVis);");
  L.push("setInterval(__checkVis, 350);");

  // 提交
  L.push("function renderExport(shot){");
  L.push("  var out = document.createElement(\"canvas\"); out.width = shot.w; out.height = shot.h;");
  L.push("  var g = out.getContext(\"2d\");");
  L.push("  g.fillStyle = \"#FFFFFF\"; g.fillRect(0, 0, shot.w, shot.h);");
  L.push("  g.drawImage(shot.img, 0, 0, shot.w, shot.h);");
  L.push("  drawAnnotations(g, shot, null);");
  L.push("  var jpg = out.toDataURL(\"image/jpeg\", 0.86);");
  L.push("  if (jpg.length > 900000){");
  L.push("    var factor = Math.min(1, 2000 / Math.max(shot.w, shot.h));");
  L.push("    if (factor < 1){");
  L.push("      var small = document.createElement(\"canvas\");");
  L.push("      small.width = Math.round(shot.w * factor); small.height = Math.round(shot.h * factor);");
  L.push("      var sg = small.getContext(\"2d\");");
  L.push("      sg.fillStyle = \"#FFFFFF\"; sg.fillRect(0, 0, small.width, small.height);");
  L.push("      sg.imageSmoothingQuality = \"high\";");
  L.push("      sg.drawImage(out, 0, 0, small.width, small.height);");
  L.push("      jpg = small.toDataURL(\"image/jpeg\", 0.82);");
  L.push("    } else {");
  L.push("      jpg = out.toDataURL(\"image/jpeg\", 0.78);");
  L.push("    }");
  L.push("  }");
  L.push("  return jpg;");
  L.push("}");
  L.push("function resetDoneButtons(words){ gridDone.textContent = \"完成\"; editDone.textContent = \"完成\"; gridDone.disabled = false; editDone.disabled = false; }");
  L.push("function submitAll(){");
  L.push("  if (exporting || !shots.length) return;");
  L.push("  exporting = true;");
  L.push("  gridDone.disabled = true; editDone.disabled = true;");
  L.push("  gridDone.textContent = \"保存中…\"; editDone.textContent = \"保存中…\";");
  L.push("  markActive(); flushDraftNow();");
  L.push("  setTimeout(function(){");
  L.push("    try {");
  L.push("      var items = [];");
  L.push("      for (var i = 0; i < shots.length; i++){");
  L.push("        var shot = shots[i];");
  L.push("        var data = renderExport(shot);");
  L.push("        items.push({ id: shot.id, d: data, w: shot.w, h: shot.h, n: shot.shapes.length, s: JSON.stringify(cleanShapes(shot.shapes)) });");
  L.push("      }");
  L.push("      var note = noteEl.value || \"\";");
  L.push("      var idx = 0;");
  L.push("      function next(){");
  L.push("        if (idx < items.length){");
  L.push("          var it = items[idx++];");
  L.push("          location.href = \"annotate-submit://shot?id=\" + encodeURIComponent(it.id) + \"&d=\" + encodeURIComponent(it.d) + \"&w=\" + it.w + \"&h=\" + it.h + \"&n=\" + it.n + \"&s=\" + encodeURIComponent(it.s) + \"&note=\" + encodeURIComponent(note) + \"&k=\" + Date.now();");
  L.push("          setTimeout(next, 260);");
  L.push("        } else {");
  L.push("          location.href = \"annotate-submit://done?note=\" + encodeURIComponent(note);");
  L.push("          setTimeout(function(){ if (exporting){ exporting = false; resetDoneButtons(); subLocked = \"保存未完成，请重试\"; console.log(\"SUBMIT_NO_RESPONSE\"); } }, 9000);");
  L.push("        }");
  L.push("      }");
  L.push("      next();");
  L.push("    } catch (e){ exporting = false; resetDoneButtons(); console.log(\"EXPORT_ERR \" + e); }");
  L.push("  }, 30);");
  L.push("}");
  L.push("function bindDone(btn){");
  L.push("  var armedAt = 0;");
  L.push("  btn.addEventListener(\"click\", function(){");
  L.push("    if (exporting) return;");
  L.push("    markActive();");
  L.push("    var now = Date.now();");
  L.push("    if (armedAt && now - armedAt <= 4000){");
  L.push("      armedAt = 0; btn.textContent = \"完成\";");
  L.push("      submitAll();");
  L.push("      return;");
  L.push("    }");
  L.push("    armedAt = now;");
  L.push("    btn.textContent = (AUTO_SEND ? \"再点一次发送\" : \"再点一次保存\") + (shots.length > 1 ? (\" \" + shots.length + \" 张\") : \"\");");
  L.push("    (function(t){ setTimeout(function(){ if (armedAt === t){ armedAt = 0; if (!exporting) btn.textContent = \"完成\"; } }, 4000); })(armedAt);");
  L.push("  });");
  L.push("}");
  L.push("bindDone(gridDone); bindDone(editDone);");
  L.push("document.getElementById(\"toGrid\").addEventListener(\"click\", function(){ if (exporting) return; markActive(); selected = null; draft = null; flushDraftNow(); showView(\"grid\"); });");
  L.push("document.getElementById(\"cancelAll\").addEventListener(\"click\", function(){ if (exporting) return; location.href = \"annotate-submit://cancel\"; });");

  // 空闲倒数
  L.push("for (var si = 0; si < subEls.length; si++) subEls[si].setAttribute(\"data-orig\", subEls[si].textContent || \"\");");
  L.push("setInterval(function(){");
  L.push("  var now = Date.now();");
  L.push("  var idleLeft = IDLE_MS - (now - lastActive);");
  L.push("  var hardLeft = HARD_MS - (now - PAGE_START);");
  L.push("  var txt = \"\";");
  L.push("  if (hardLeft <= 30000 && hardLeft > 0) txt = \"已到单场最长时长，\" + Math.ceil(hardLeft / 1000) + \" 秒后自动关闭\";");
  L.push("  else if (idleLeft <= 30000 && idleLeft > 0) txt = \"长时间未操作，\" + Math.ceil(idleLeft / 1000) + \" 秒后自动关闭（继续操作可保持）\";");
  L.push("  else if (subLocked) txt = subLocked;");
  L.push("  for (var i = 0; i < subEls.length; i++) subEls[i].textContent = txt || subEls[i].getAttribute(\"data-orig\") || \"\";");
  L.push("}, 1000);");

  // 启动
  L.push("function startApp(){");
  L.push("  shots = shots.filter(function(s){ return s && s.ok; });");
  L.push("  if (!shots.length){ document.getElementById(\"loading\").textContent = \"截图加载失败\"; console.log(\"IMG_ALL_FAILED\"); return; }");
  L.push("  noteEl.value = INIT.note || \"\"; growNote();");
  L.push("  var focusId = String(INIT.focusShotId || \"\");");
  L.push("  var target = null;");
  L.push("  for (var i = 0; i < shots.length; i++) if (shots[i].id === focusId) target = shots[i];");
  L.push("  if (target) { openEdit(target.id); return; }");
  L.push("  if (shots.length === 1){ openEdit(shots[0].id); return; }");
  L.push("  showView(\"grid\");");
  L.push("}");
  L.push("function checkLoaded(){ if (loadedCount < totalShots) return; startApp(); }");
  L.push("(function(){");
  L.push("  if (!totalShots){ document.getElementById(\"loading\").textContent = \"没有可批注的截图\"; return; }");
  L.push("  for (var i = 0; i < INIT.shots.length; i++){");
  L.push("    (function(sh){");
  L.push("      var rec = { id: String(sh.id), mime: sh.mime || \"image/png\", img: null, w: 0, h: 0, ok: false, shapes: Array.isArray(sh.shapes) ? sh.shapes : [] };");
  L.push("      shots.push(rec);");
  L.push("      var im = new Image();");
  L.push("      im.onload = function(){ rec.img = im; rec.w = im.naturalWidth; rec.h = im.naturalHeight; rec.ok = rec.w > 0 && rec.h > 0; loadedCount++; checkLoaded(); };");
  L.push("      im.onerror = function(){ rec.ok = false; loadedCount++; console.log(\"IMG_LOAD_ERROR \" + rec.id); checkLoaded(); };");
  L.push("      im.src = \"data:\" + rec.mime + \";base64,\" + sh.b64;");
  L.push("    })(INIT.shots[i]);");
  L.push("  }");
  L.push("})();");
  L.push("window.addEventListener(\"resize\", function(){ if (editView.className.indexOf(\"on\") >= 0){ fitEdit(); renderEdit(); } });");
  L.push("</scr" + "ipt></body></html>");
  return L.join("\n");
}

function Annotator(ctx) {
  var UI = ctx.UI;
  var M = ctx.Modifier;
  var readyState = ctx.useState("annotator_ready", false);
  var errState = ctx.useState("annotator_error", "");
  var revState = ctx.useState("annotator_rev", 1);
  var ready = readyState[0];
  var setReady = readyState[1];
  var errText = errState[0];
  var setErrText = errState[1];
  var rev = revState[0];
  var setRev = revState[1];
  if (!PAGE.rev) PAGE.rev = rev || 1;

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

  function parseMaybe(r) {
    var x = r;
    if (typeof x === "string") { try { x = JSON.parse(x); } catch (e) {} }
    return x;
  }

  function chain(fn) {
    var prev = PAGE.chain || Promise.resolve();
    PAGE.chain = prev.then(fn).catch(function (e) {
      log("chain_error", null, String(e && e.message ? e.message : e));
    });
    return PAGE.chain;
  }

  function pullSession() {
    if (ToolPkg && ToolPkg.ipc && ToolPkg.ipc.call) {
      return ToolPkg.ipc.call("annotate.get_session", {});
    }
    return Promise.reject(new Error("当前运行时不支持插件内部会话通道"));
  }

  function fetchSessionShots(s) {
    var out = [];
    if (s && s.ok && Array.isArray(s.shots)) {
      for (var i = 0; i < s.shots.length; i++) {
        var sh = s.shots[i] || {};
        if (!sh.imageBase64) continue;
        out.push({
          id: String(sh.id || ("s" + i)),
          mime: sh.mime || "image/png",
          b64: String(sh.imageBase64),
          shapes: Array.isArray(sh.shapes) ? sh.shapes : []
        });
      }
    }
    return out;
  }

  function applySession(s, bump) {
    var initShots = fetchSessionShots(s);
    if (!s || !s.ok || !initShots.length) return false;
    PAGE.token = String(s.token || "");
    PAGE.shotsCount = initShots.length;
    PAGE.html = buildHtml({
      token: PAGE.token,
      source: s.source || "image",
      allowAdd: !!s.allowAdd,
      note: s.note || "",
      idleMs: Number(s.idleMs) || 180000,
      hardMs: Number(s.hardMs) || 600000,
      focusShotId: s.focusShotId || "",
      shots: initShots
    });
    log("session_loaded", JSON.stringify({ token: PAGE.token, shots: initShots.length, htmlLen: PAGE.html.length, pause: !!s.paused, caller: s._caller || "" }), null);
    if (bump) {
      PAGE.rev = (PAGE.rev || 1) + 1;
      setRev(PAGE.rev);
    }
    return true;
  }

  function initialize() {
    PAGE.chain = null;
    pullSession().then(function (res) {
      var s = parseMaybe(res);
      if (!applySession(s, false)) {
        log("session_error", s && s._meta ? JSON.stringify(s._meta).slice(0, 800) : null, (s && s.error) || "没有会话");
        setErrText(((s && s.error) || "没有待批注的图片") + (s && s._caller ? " [caller=" + s._caller + "]" : ""));
        setReady(true);
        return;
      }
      try { startMetaWatch(); } catch (eMW) { log("meta_watch_error", null, String(eMW && eMW.message ? eMW.message : eMW)); }
      setReady(true);
    }).catch(function (e) {
      var msg = String(e && e.message ? e.message : e);
      log("session_call_error", null, msg);
      setErrText(msg);
      setReady(true);
    });
  }

  // 定时轻量查询会话状态（不读图片）：收起→点悬浮球截新图后，宿主把批注层重新显示出来时立刻重建页面回到宫格，
  // 不依赖 WebView 页面可见性事件（后台 WebView 的定时器/事件可能被系统延迟，之前会卡在“收起中”）。
  function startMetaWatch() {
    if (PAGE.metaTimer) return;
    log("meta_watch_start", String(PAGE.token || "").slice(0, 24), null);
    if (typeof setInterval === "function") {
      PAGE.metaTimer = setInterval(function () {
        try { tickMeta(); } catch (eTick) {}
      }, 600);
    } else {
      (function loop() {
        PAGE.metaTimer = setTimeout(function () {
          try { tickMeta(); } catch (eTick2) {}
          loop();
        }, 600);
      })();
    }
  }

  function tickMeta() {
    if (!PAGE.token || PAGE.reloading) return;
    if (typeof ToolPkg === "undefined" || !ToolPkg.ipc || !ToolPkg.ipc.call) return;
    ToolPkg.ipc.call("annotate.get_session_meta", {}).then(function (res) {
      var m = parseMaybe(res);
      if (!m || !m.ok || !m.token) return;
      if (String(m.token) !== String(PAGE.token)) return;
      if (m.paused) return;
      var n = Number(m.shotsCount) || 0;
      var cur = Number(PAGE.shotsCount) || 0;
      if (n > cur) {
        log("meta_grown", JSON.stringify({ from: cur, to: n }), null);
        reloadIfGrown();
      } else if (n !== cur) {
        PAGE.shotsCount = n;
      }
    }).catch(function () {});
  }

  // 批注层重新显示后（收起 → 截新图 → 重新显示）：若会话里多出了新截图，就重建页面直接落在宫格
  function reloadIfGrown() {
    if (PAGE.reloading) return;
    PAGE.reloading = true;
    pullSession().then(function (res) {
      PAGE.reloading = false;
      var s = parseMaybe(res);
      if (!s || !s.ok) return;
      if (s.paused) return;
      var n = Array.isArray(s.shots) ? s.shots.length : 0;
      if (n <= (PAGE.shotsCount || 0)) return;
      log("reload_grown", JSON.stringify({ from: PAGE.shotsCount || 0, to: n }), null);
      applySession(s, true);
    }).catch(function (e) {
      PAGE.reloading = false;
      log("reload_error", null, String(e && e.message ? e.message : e));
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
      key: "annotator_webview_" + (PAGE.rev || 1),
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
        var text = typeof msg === "string" ? msg : JSON.stringify(msg);
        if (text && text.indexOf("ADRAFT:") === 0) {
          try {
            var d = JSON.parse(text.slice(7));
            ctx.callTool("annotate:save_draft", {
              token: PAGE.token,
              note: d && d.note !== undefined && d.note !== null ? String(d.note) : "",
              shapes: JSON.stringify(d && Array.isArray(d.shapes) ? d.shapes : []),
              shots: JSON.stringify(d && Array.isArray(d.shots) ? d.shots : [])
            }).catch(function () {});
          } catch (eDraft) {}
          return;
        }
        if (text === "AVISIBLE") {
          log("page_visible", "shots=" + (PAGE.shotsCount || 0), null);
          reloadIfGrown();
          return;
        }
        if (text && text.indexOf("ADEL:") === 0) {
          var delId = text.slice(5);
          ctx.callTool("annotate:remove_shot", { token: PAGE.token, shotId: delId }).then(function (r) {
            var rr = parseMaybe(r);
            if (rr && rr.ok) { PAGE.shotsCount = Number(rr.shotsCount) || PAGE.shotsCount; log("remove_ok", JSON.stringify({ shotId: delId, shotsCount: rr.shotsCount }), null); }
            else log("remove_failed", JSON.stringify({ shotId: delId, error: rr && rr.error ? String(rr.error) : "" }), String((rr && rr.error) || "remove failed"));
          }).catch(function (e) { log("remove_error", delId, String(e && e.message ? e.message : e)); });
          return;
        }
        log("console", text, null);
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
        return { action: "block" };
      },
      onShouldOverrideUrlLoading: function (request) {
        var url = request && typeof request.url === "string" ? request.url : "";
        if (url.indexOf("annotate-submit://shot") === 0) {
          var qs = parseQuery(url);
          var sid = qs.id || "";
          var shotData = qs.d || "";
          var shotNote = qs.note || "";
          chain(function () {
            return ctx.callTool("annotate:submit_annotation", {
              token: PAGE.token,
              shotId: sid,
              dataURL: shotData,
              note: shotNote,
              width: Number(qs.w) || 0,
              height: Number(qs.h) || 0,
              shapes: Number(qs.n) || 0,
              shapesData: qs.s || ""
            }).then(function (res) {
              var rr = parseMaybe(res);
              if (rr && rr.ok === false) log("shot_save_failed", JSON.stringify({ shotId: sid, dataLen: shotData.length, error: String(rr.error || "") }), String(rr.error || ""));
              else log("shot_saved", JSON.stringify({ shotId: sid, dataLen: shotData.length, savedPath: rr && rr.savedPath ? String(rr.savedPath) : "" }), null);
            });
          });
          return { action: "cancel" };
        }
        if (url.indexOf("annotate-submit://done") === 0) {
          var qd = parseQuery(url);
          var finalNote = qd.note !== undefined ? qd.note : "";
          chain(function () {
            return ctx.callTool("annotate:submit_annotation", {
              token: PAGE.token,
              finalize: true,
              note: finalNote
            }).then(function (saveResult) {
              var sr = parseMaybe(saveResult);
              if (sr && sr.ok === false) {
                log("submit_failed", JSON.stringify({ error: String(sr.error || "") }), String(sr.error || "submit failed"));
              } else {
                log("submitted", JSON.stringify({ shotCount: sr && sr.shots ? sr.shots : 0, savedPath: sr && sr.savedPath ? sr.savedPath : "" }), null);
              }
            });
          });
          return { action: "cancel" };
        }
        if (url.indexOf("annotate-submit://cancel") === 0) {
          ctx.callTool("annotate:cancel_annotation", { token: PAGE.token }).catch(function () {});
          return { action: "cancel" };
        }
        if (url.indexOf("annotate-action://collapse") === 0) {
          // 等草稿回传落盘后再收起：宿主隐藏批注层并亮出悬浮球（不关会话），之后点悬浮球截新图
          setTimeout(function () {
            ctx.callTool("annotate:collapse_annotation", { token: PAGE.token }).then(function (r) {
              var rr = parseMaybe(r);
              if (rr && rr.ok === false) {
                log("collapse_failed", JSON.stringify({ error: String(rr.error || "") }), String(rr.error || ""));
              } else log("collapse_ok", JSON.stringify(rr), null);
            }).catch(function (e) {
              log("collapse_error", null, String(e && e.message ? e.message : e));
            });
          }, 420);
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
