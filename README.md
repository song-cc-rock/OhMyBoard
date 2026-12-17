<p align="center"><img src="src/mark.svg" alt="OhMyBoard 图标" width="72"></p>
<h1 align="center">OhMyBoard</h1>
<p align="center">把本机 Codex 对话自动整理成每天的工作记录。</p>
<p align="center">Windows x64 · 本地只读同步 · 简体中文 / English</p>

![今天的任务列表、近 16 周热力图和工作区](docs/images/tasks.png)

打开 OhMyBoard，就能看到今天做过的需求、修复和排查。它每 10 秒检查一次本机 Codex 会话，把同一项工作的多轮进展归到一张卡片，提取摘要、标签和验证状态。关闭应用后同步停止，下次打开会补录本机仍保留的记录。

## 页面预览

| 看板 · 按进度查看任务 | 日历 · 点击日期回看当天记录 |
| --- | --- |
| [![看板](docs/images/board.png)](docs/images/board.png) | [![日历](docs/images/calendar.png)](docs/images/calendar.png) |
| **统计 · 近 7 天的工作区与进度分布** | **设计 · 外观、主题色、语言与字体** |
| [![统计](docs/images/insights.png)](docs/images/insights.png) | [![设计](docs/images/design.png)](docs/images/design.png) |
| **工作简报 · 按日或按周回顾** | **深色外观 · 按状态筛选任务** |
| [![工作简报](docs/images/brief.png)](docs/images/brief.png) | [![深色任务列表](docs/images/dark.png)](docs/images/dark.png) |

以上截图均由 Windows 桌面应用加载独立生成的示例会话后截取。点击图片可查看大图。

## 从源码启动

在 Windows x64 上安装 Git、Node.js 24 和完整版 64 位 CPython 3.11。确保 PowerShell 能通过 `python` 命令运行 Python，并已在这台电脑上使用过 Codex 桌面版。

```powershell
git clone https://github.com/song-cc-rock/OhMyBoard.git
cd OhMyBoard
npm ci
npm start
```

仓库只提供源码和示例截图。运行 `npm test` 可验证同步、日期、工作区和语言处理。运行 `npm run dist` 可生成未签名的 Windows 目录版。双击 `release\win-unpacked\OhMyBoard.exe` 启动。分发时请保留整个 `win-unpacked` 目录，其中已包含 Python 运行时。

## 日常使用

- **查找工作**　用中栏的热力图、日期、分类和工作区组合筛选。按 `Ctrl + F` 搜索标题、摘要、标签或 PR 编号。点击右侧标题旁的按钮可以收起或展开中栏。单击日期可打开日历。
- **跟进任务**　选择顶部的状态卡片筛选任务，点击「更新时间」切换排序。列表中的状态下拉框可以直接修改本轮进度。切换到看板视图后，三种状态分栏展示。
- **整理简报**　点击左侧文档图标，在日报和周报之间切换。按日期和工作区整理任务，隐藏的记录会自动排除。核对预览后点击「复制简报」获取纯文本，应用不会自动发送。
- **管理工作区**　默认按关键词分到工作、学习、副业或收件箱。点击工作区旁的加号即可新增或改名。标题含自建工作区名称时会优先归入该区，手动指定的归属优先级最高。
- **查看详情**　点击卡片查看各轮进展、修改标题或纠正状态。星标可以收藏，已隐藏的任务可以恢复。跳转原会话依赖 Codex 桌面版注册的链接协议。
- **调整外观**　点击左下角调色板，选择浅色或深色外观。两种外观都可以搭配六种主题色，也可以选择「无主题色」使用中性灰。界面支持简体中文和英文，字体可选系统默认、微软雅黑、等线、宋体或等宽字体。缺少相应字体时由系统回退。切换界面语言会保留原文和自定义名称。主题色、语言、字体和视图选择会保存在本机。

## 如何理解一张卡片

| 字段 | 计算方式 |
| --- | --- |
| 任务 | 同一主会话的追问默认合并。工单号变化或明确提出新需求时尝试拆分。不同会话分别记录，普通问答也可能出现。 |
| 进度 | 根据轮次状态和最终答复推断。中断、失败或结论不明确的工作进入待验证。应用不会重新执行测试或查询远端 PR。手动纠正只覆盖当前轮次及其识别结果。 |
| 日期和时长 | 已结束的轮次按本机结束日展示，进行中的按开始日展示。时长累计各轮 Codex 用时，包含等待时间，跨夜时从筛选起点截取。请勿直接用作个人工时。 |
| 变更和统计 | 变更次数按 `fileChange` 事件计算，同一文件可能计多次。热力图按天去重，近 7 天总数按任务去重。 |

## 本地数据与兼容性

[Python 同步脚本](sync/reader.py) 以 SQLite 只读模式访问 `CODEX_HOME` 指定的目录，默认使用 `%USERPROFILE%\.codex`。目前已验证 `state_5.sqlite` 与 `thread_history_1.sqlite` 这组数据库。Codex 的内部表结构若发生变化，同步脚本也需要适配。

应用读取主会话元数据、用户文字、最终答复和文件变更计数，跳过子任务。摘要和分类使用本地规则，无需模型密钥。自动分类主要识别中文关键词。应用退出后不另存会话副本，手动编辑的标题、工作区、收藏和隐藏状态会保存在本机。摘要可能包含工作内容，分享截图前请自行核对。

桌面窗口和同步进程由 [Electron](electron/main.cjs) 管理，界面使用 [React](src/main.jsx)、CSS 和 Lucide 图标，前端由 Vite 构建。
