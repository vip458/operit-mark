// 屏幕批注面板：只读信息看板，说明怎么用并列出最近批注；批注入口由 AI 工具调用。
function AnnotateHome(ctx) {
  var UI = ctx.UI;
  var M = ctx.Modifier;
  var PAGE_BG = "#F5F6F8";
  var INK = "#111114";
  var SUB = "#7C828C";
  var FAINT = "#A6ABB3";

  var itemsState = ctx.useState("recent_items", []);
  var items = itemsState[0];
  var setItems = itemsState[1];
  var loadedRef = ctx.useRef("recent_loaded", false);

  function loadRecent() {
    if (loadedRef.current) return;
    loadedRef.current = true;
    try {
      ctx.callTool("annotate:recent_annotations", { limit: 4 }).then(function (res) {
        var o = res;
        if (typeof o === "string") { try { o = JSON.parse(o); } catch (e) { o = null; } }
        setItems((o && o.items) || []);
      }).catch(function () {});
    } catch (e) {}
  }

  function card(key, children) {
    return UI.Card({
      key: key,
      modifier: M.fillMaxWidth(),
      containerColor: "#FFFFFF",
      elevation: 0,
      shape: { type: "rounded", cornerRadius: 18 },
      content: UI.Column({ modifier: M.padding(16), content: children })
    });
  }

  function stepRow(num, text) {
    return UI.Row({
      modifier: M.fillMaxWidth().padding(0, 5),
      verticalAlignment: "center",
      content: [
        UI.Text({ text: num, style: "labelMedium", color: FAINT, modifier: M.width(26) }),
        UI.Text({ text: text, style: "bodyMedium", color: INK, modifier: M.weight(1) })
      ]
    });
  }

  function fmtTime(t) {
    if (!t) return "";
    var d = new Date(t);
    var p = function (n) { return ("0" + n).slice(-2); };
    return (d.getMonth() + 1) + "月" + d.getDate() + "日 " + p(d.getHours()) + ":" + p(d.getMinutes());
  }

  function fmtSize(n) {
    if (!n) return "";
    if (n >= 1024 * 1024) return (n / 1024 / 1024).toFixed(1) + " MB";
    return Math.max(1, Math.round(n / 1024)) + " KB";
  }

  var children = [];

  children.push(UI.Text({ text: "屏幕批注", style: "titleLarge", fontWeight: "700", color: INK }));
  children.push(UI.Spacer({ height: 4 }));
  children.push(UI.Text({ text: "把截图圈出来，连同说明一起交给 AI", style: "bodySmall", color: SUB }));

  children.push(UI.Spacer({ height: 12 }));

  children.push(card("card_how", [
    UI.Row({
      modifier: M.fillMaxWidth(),
      verticalAlignment: "center",
      content: [
        UI.Icon({ name: "Edit", tint: INK, size: 18 }),
        UI.Spacer({ width: 8 }),
        UI.Text({ text: "怎么用", style: "titleSmall", fontWeight: "600", color: INK, modifier: M.weight(1) })
      ]
    }),
    UI.Spacer({ height: 8 }),
    stepRow("01", "点屏幕上的悬浮球，自动截取当前屏幕"),
    stepRow("02", "用画笔、矩形、箭头圈画重点，可填写说明；点「排序」在图片中央放序号 ①，继续点 ②③…"),
    stepRow("03", "点「继续截图」会收起批注层并亮出悬浮球，切到要截的界面再点悬浮球，新图追加后回到宫格；长按瓦片排序、点 × 移除"),
    stepRow("04", "点「完成」后再点一次确认，整组带标注图片和说明发送到当前对话（默认触发 AI 回复）")
  ]));

  var recentBody = [
    UI.Row({
      modifier: M.fillMaxWidth(),
      verticalAlignment: "center",
      content: [
        UI.Icon({ name: "InsertDriveFile", tint: INK, size: 18 }),
        UI.Spacer({ width: 8 }),
        UI.Text({ text: "最近批注", style: "titleSmall", fontWeight: "600", color: INK, modifier: M.weight(1) }),
        UI.Text({ text: items.length ? (items.length + " 张") : "", style: "labelMedium", color: FAINT })
      ]
    }),
    UI.Spacer({ height: 6 })
  ];
  if (items.length) {
    items.forEach(function (it, idx) {
      recentBody.push(UI.Row({
        key: "recent_" + idx,
        modifier: M.fillMaxWidth().padding(0, 6),
        verticalAlignment: "center",
        content: [
          UI.Icon({ name: "InsertDriveFile", tint: SUB, size: 16 }),
          UI.Spacer({ width: 10 }),
          UI.Column({
            modifier: M.weight(1),
            content: [
              UI.Text({ text: it.name, style: "bodyMedium", color: INK, maxLines: 1 }),
              UI.Text({ text: (fmtTime(it.time) + " · " + fmtSize(it.size)).replace(/^ · /, ""), style: "bodySmall", color: FAINT })
            ]
          })
        ]
      }));
    });
  } else {
    recentBody.push(UI.Text({ text: "还没有批注记录", style: "bodySmall", color: FAINT }));
  }
  children.push(card("card_recent", recentBody));

  children.push(UI.Spacer({ height: 12 }));
  children.push(UI.Text({ text: "图片保存在 " + "/sdcard/MT2/screen_annotate", style: "bodySmall", color: FAINT }));

  return UI.Column({
    modifier: M.fillMaxSize().background(PAGE_BG),
    onLoad: loadRecent,
    content: [
      UI.LazyColumn({
        modifier: M.weight(1).fillMaxWidth().padding(16),
        spacing: 12,
        content: children
      })
    ]
  });
}

exports.default = AnnotateHome;
