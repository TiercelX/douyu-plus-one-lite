# 斗鱼弹幕 +1 轻量版

在斗鱼网页直播间使用的非官方 Tampermonkey 用户脚本。

- 悬停在视频画面里的文字弹幕上。橙色「+1」位于原生「加一」的位置，可通过原生输入框发送同样的文字。输入框已有草稿时会跳过，原生「加一」仍在菜单里。
- 切到后台标签页时，尽量保持直播播放。效果取决于播放器和浏览器的休眠设置。
- 进入直播间时选择最高可用的非付费画质。之后仍可手动切换。

## 安装

安装 Tampermonkey 后，打开 [DouyuPlusOne.user.js](https://raw.githubusercontent.com/TiercelX/douyu-plus-one-lite/main/DouyuPlusOne.user.js) 并确认安装。打开或刷新斗鱼直播间即可使用。已经安装其他版本时，请只启用其中一个。

脚本通过网页的播放器控件和原生弹幕输入框运行，不读取 Cookie，不发起跨站请求。

弹幕「+1」的交互参考了 [DouyuEx](https://github.com/qianjiachun/douyuEx)。
