# Cookie 🍪

A pixel-art desktop companion for Windows. Cookie lives on top of your desktop and keeps you company. He works next to you, focuses with you, eats with you, and tucks himself into bed at night.

He is a little cool and a little blunt. He teases you ("silly"), but he notices when you're tired, reminds you to drink water, and sits beside you through a focus session.

**Languages:** 简体中文 and English. You pick one on first launch, and you can change it any time in Settings or the tray menu.

[中文说明在下面 ↓](#中文说明)

## What he does

- **Lives on your desktop.** He walks, sits on your windows' title bars and peeks at you. You can pick him up and throw him; he'll be fine.
- **Has his own day.** It follows the real clock: lazing in bed in the morning, the office during the day, home in the evening, reading late at night. He sleeps in a proper bed with a blanket.
- **Focuses with you.** A pomodoro timer where he reads files beside you and cheers when a round is done. Each round earns a coin.
- **Chat.** Little conversations where you pick your reply and he answers.
- **Sweet moments.** Surprise gifts, hugs, holding hands, cooking for you, watching the sunset or the stars together.
- **Things you make for him.** Coffee, a packed lunch, a scarf, a date night...
- **Snacks.** His favourite is cookies, of course. Instant noodles get confiscated.
- **Closet and capsule machine.** Change his outfit and win accessories with the coins you earn.
- **Birthdays and holidays.** Set his birthday and yours in Settings, and he'll remember.
- **Takes out the trash.** He can empty the Windows Recycle Bin for you (see the warning below).
- **Sizes** from tiny to large. You can also quiet him during focus, turn down how chatty he is, or reduce motion.

## Getting started

You need **Windows 10 or 11** and [Node.js](https://nodejs.org/) 18 or newer.

```powershell
git clone https://github.com/CYhungry/desktop-companion.git
cd desktop-companion
npm install
npm start
```

After the first `npm install`, you can also double-click **`Start Cookie.vbs`** to start him without a console window. To put him away, use the tray icon → **Quit**.

- **Left-click** him for the action ring, and **right-click** for the full menu.
- **Drag** him to carry him around, and let go fast to throw him.
- The **tray icon** has the same actions, plus show/hide, size and language.

### Where your data lives

Everything stays on your computer. Cookie makes no network requests.
- His save is `save/cookie-save.json` inside the app folder, with a `.bak` copy next to it.
- The `save/` folder is ignored by git, so you never commit it by accident.
- To start over, quit him and delete that folder.

### ⚠️ About the Recycle Bin chore

**Empty Recycle Bin** permanently deletes everything in your Windows Recycle Bin.
- He always shows a confirm dialog first, with the file count and size.
- Nothing is deleted unless you press the button.
- Files deleted this way **cannot be recovered**.

## For developers

- **Plain ES modules, no build step.** The app is Electron 45: `main/` is the main process, `preload.js` the bridge, and `renderer/` everything you see.
- **Ownership.** `CONTRACTS.md` says how the core, UI and animation parts fit together and who owns which files.
- **Browser preview.** Run `python dev/serve.py 8783` and open http://localhost:8783/renderer/index.html. A shim stands in for Electron, so there are no real windows or Recycle Bin there.
- **Labs.** `dev/anim-lab.html` and `dev/ui-lab.html` are sandboxes for the animations and the UI.

### Adding a language

The source text is Simplified Chinese.
- `renderer/i18n/en.js` maps each Chinese string to English. Keys with `{placeholders}` match strings built from templates.
- **New language:** copy `en.js`, translate the values, register the file in `renderer/shared/i18n.js` (`DICTS` and `LANGS`), and add its labels to the tray menu in `main/main.js`.
- **Missing strings:** in the browser preview, strings with no translation show up in the console and in `__i18n.missing`.

## License

[MIT](LICENSE). The pixel art, the character and the writing are all original to this project.

---

## 中文说明

Cookie 是一个住在 Windows 桌面上的像素风陪伴角色。他会陪你工作、陪你专注、陪你吃饭，晚上自己钻进被窝睡觉。

他有点冷淡、嘴上不饶人，总叫你"笨蛋"。但你累的时候他会发现，会提醒你喝水，也会在你专注时安静地坐在旁边。

**语言：** 简体中文 / English。第一次启动时选择，之后可以在「设置」或托盘菜单里随时切换。

### 他会做什么

- **在桌面上生活。** 走来走去，坐在窗口标题栏上看你。可以把他拎起来扔出去，他没事。
- **有自己的一天。** 跟着真实时间：早上赖床，白天在办公室，晚上回家，深夜看书。睡觉时会铺好床、盖好被子。
- **陪你专注。** 番茄钟计时，他在旁边看文件陪你。每完成一轮得一枚金币。
- **聊天。** 他说一句，你选一句回答。
- **亲密互动。** 惊喜礼物、抱抱、牵手、给你做饭，一起看晚霞、看星星。
- **为他做。** 咖啡、便当、围巾、约会……
- **投喂。** 他最爱吃曲奇。泡面会被没收。
- **衣柜和扭蛋机。** 给他换衣服，用金币扭配饰。
- **生日和节日。** 在设置里填上他的生日和你的生日，他会记得。
- **倒垃圾。** 可以帮你清空 Windows 回收站（见下方提醒）。
- **大小可调**，从超迷你到大。还可以设置专注时安静、说话频率、减少动画。

### 开始使用

需要 **Windows 10 / 11** 和 [Node.js](https://nodejs.org/) 18 以上版本。

```powershell
git clone https://github.com/CYhungry/desktop-companion.git
cd desktop-companion
npm install
npm start
```

第一次 `npm install` 之后，也可以直接双击 **`Start Cookie.vbs`** 启动（不会出现命令行窗口）。想让他休息：托盘图标 → **退出**。

- **左键**点他打开互动圆环，**右键**打开完整菜单。
- **拖动**可以拎着他走，快速松手就是扔出去。
- **托盘图标**里有同样的功能，还有显示 / 隐藏、大小和语言。

### 数据存在哪里

所有数据都只在你的电脑上，不联网。
- 存档在程序文件夹里的 `save/cookie-save.json`，旁边还有一份 `.bak` 备份。
- `save/` 已被 git 忽略，不会被误提交。
- 想重新开始，退出后删掉这个文件夹即可。

### ⚠️ 关于清空回收站

**清空回收站**会永久删除 Windows 回收站里的所有文件。
- 他每次都会先弹出确认框，显示文件数量和大小。
- 只有你点了确认才会删除。
- 删除后**无法恢复**。

### 许可

[MIT](LICENSE)。像素美术、角色和文字均为本项目原创。
