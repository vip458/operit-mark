// 常驻悬浮球：点击后截屏并进入批注，完成后自动把带标注图片放进 Operit2 输入框。
function Ball(ctx) {
  var UI = ctx.UI;
  var M = ctx.Modifier;

  return UI.Box({
    modifier: M.fillMaxSize()
      .clip({ type: "circle" })
      .background("#FFFFFF")
      .border(1, "#E4E7EC", { type: "circle" })
      .shadow(6, { type: "circle" })
      .clickable(function () {
        try {
          ctx.callTool("annotate:ball_quick", {}).catch(function () {});
        } catch (e) {}
      }),
    contentAlignment: "center",
    content: [
      UI.Icon({ name: "Edit", tint: "#111114", size: 22 })
    ]
  });
}

exports.default = Ball;
