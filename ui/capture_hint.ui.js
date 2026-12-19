// 截屏前的提示小浮窗：提示用户切到目标界面，随后由工具自动关掉再截屏。
function CaptureHint(ctx) {
  var UI = ctx.UI;
  var M = ctx.Modifier;
  return UI.Column({
    modifier: M.fillMaxSize()
      .background("#FFFFFF", { type: "rounded", cornerRadius: 18 })
      .padding(14),
    content: [
      UI.Row({
        modifier: M.fillMaxWidth(),
        verticalAlignment: "center",
        content: [
          UI.Icon({ name: "Schedule", tint: "#FF612E", size: 16 }),
          UI.Spacer({ width: 8 }),
          UI.Text({
            text: "准备截屏",
            color: "#111114",
            style: "titleSmall",
            fontWeight: "600",
            modifier: M.weight(1)
          })
        ]
      }),
      UI.Spacer({ height: 6 }),
      UI.Text({
        text: "请切到要批注的界面，马上自动截取",
        color: "#7C828C",
        style: "bodySmall",
        maxLines: 2
      })
    ]
  });
}

exports.default = CaptureHint;
