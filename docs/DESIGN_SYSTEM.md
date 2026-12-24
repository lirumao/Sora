# Sora Design System

> **Apple Minimalist Pure White** — 极简纯白桌面工程美学。  
> Sora 以高纯度留白、克制的层级对比、低饱和度莫兰迪分支色与精确的微交互，为高频 Git 操作提供安静、清晰且专注的视觉环境。

---

## 1. 设计原则 (Design Principles)

1. **纯白呼吸感 (Pure White Clarity)**：以 `#FFFFFF` 为主画布、`#F7F7F8` 为辅助侧栏与次级面板，避免大面积深灰或厚重边框造成的压迫感。
2. **克制的层级与边框 (Restrained Hierarchy)**：优先使用极微弱的发丝线（Hairline Border）与轻量表面阶梯区分区域，而非高对比分割线。
3. **语义色与分支色分离 (Semantic vs. Branch Separation)**：
   - 交互主色固定为 Apple System Blue（`#007AFF` / `#0A84FF`）。
   - 状态语义（新增/修改/冲突）采用高辨识度系统语义色。
   - 提交图谱（Commit Graph）分支泳道采用 **8 色莫兰迪色板**，保证长时间阅读不刺眼。
4. **信息密度与对齐 (Precision Density)**：数字、SHA 哈希、时间、增删行数强制使用等宽字体与表格数字对齐（`tabular-nums`）。

---

## 2. 色彩系统 (Color Tokens)

### 2.1 Light Mode（默认纯白主题）

| Token | Hex / Value | 用途说明 |
|---|---|---|
| `--color-app` | `#FFFFFF` | 主画布、Commit Graph 背景、主编辑器底色 |
| `--color-panel` | `#F7F7F8` | 侧边栏（Branch / Worktree Sidebar）、次级面板背景 |
| `--color-panel-raised` | `#FFFFFF` | 卡片、弹出菜单、Worktree 卡片表面 |
| `--color-elevated` | `#F2F2F7` | 输入框、分段控制器底槽、次级按钮底色 |
| `--color-hover` | `#EBEBF0` | 列表行、工具栏按钮悬停态 |
| `--color-active` | `#E5E5EA` | 列表按压/选中态（或叠加 `rgba(0, 122, 255, 0.10)`） |
| `--color-border` | `rgba(0, 0, 0, 0.06)` | 发丝线边框、区域分隔线 |
| `--color-border-strong` | `rgba(0, 0, 0, 0.12)` | 输入框描边、卡片高亮边框、悬浮窗外框 |
| `--color-fg` | `#1D1D1F` | 主文本、提交标题、文件名 |
| `--color-fg-muted` | `#6E6E73` | 次级文本、作者名、相对时间、次要图标 |
| `--color-fg-subtle` | `#8E8E93` | 占位符、禁用文本、行号 |
| `--color-accent` | `#007AFF` | 主强调色、主按钮、HEAD 徽章、当前聚焦指示 |
| `--color-accent-strong` | `#0062CC` | 主强调色悬停/按下态 |
| `--color-accent-soft` | `rgba(0, 122, 255, 0.12)` | 选中项背景、文本选区、快捷键高亮 |

### 2.2 Dark Mode（深色模式）

| Token | Hex / Value | 用途说明 |
|---|---|---|
| `--color-app` | `#1C1C1E` | 主画布、Commit Graph 背景 |
| `--color-panel` | `#242426` | 侧边栏、次级面板背景 |
| `--color-panel-raised` | `#2C2C2E` | 卡片、弹出层、Worktree 卡片表面 |
| `--color-elevated` | `#323236` | 输入框、分段控制器底槽 |
| `--color-hover` | `#3A3A3C` | 悬停背景 |
| `--color-active` | `#48484A` | 激活/选中背景 |
| `--color-border` | `rgba(255, 255, 255, 0.08)` | 发丝线边框 |
| `--color-border-strong` | `rgba(255, 255, 255, 0.16)` | 强边框与弹窗描边 |
| `--color-fg` | `#F5F5F7` | 主文本 |
| `--color-fg-muted` | `#98989D` | 次级文本 |
| `--color-fg-subtle` | `#636366` | 占位符、行号、弱提示 |
| `--color-accent` | `#0A84FF` | 主强调色 |
| `--color-accent-strong` | `#409CFF` | 主强调色悬停态 |
| `--color-accent-soft` | `rgba(10, 132, 255, 0.18)` | 选中项软高亮 |

### 2.3 语义色 (Semantic Colors)

| Token | Light | Dark | 适用场景 |
|---|---|---|---|
| `--color-success` | `#34C759` | `#30D158` | 已暂存（Staged）、Diff 新增行、`+` 统计、推送成功 |
| `--color-warning` | `#FF9500` | `#FF9F0A` | 已修改（Modified）、游离 HEAD（Detached）、滞后提醒 |
| `--color-danger` | `#FF3B30` | `#FF453A` | 合并冲突（Conflict）、Diff 删除行、危险操作确认 |
| `--color-info` | `#007AFF` | `#0A84FF` | 重命名（Renamed）、同步中、信息提示 |

Diff 行背景采用极低透明度叠层，避免遮盖语法高亮：
- Added Line BG: `rgba(52, 199, 89, 0.10)` (Light) / `rgba(48, 209, 88, 0.14)` (Dark)
- Removed Line BG: `rgba(255, 59, 48, 0.09)` (Light) / `rgba(255, 69, 58, 0.14)` (Dark)

### 2.4 8 色莫兰迪分支色板 (Morandi Branch Palette)

Commit Graph 泳道使用 8 个低饱和度莫兰迪色循环映射，确保在 `#FFFFFF` 纯白与 `#1C1C1E` 深色背景上均具备柔和对比度：

| Lane Token | 色调名称 | Light | Dark |
|---|---|---|---|
| `--color-lane-0` | 雾霾靛蓝 (Slate Indigo) | `#5E7CE2` | `#7B96F0` |
| `--color-lane-1` | 鼠尾草绿 (Sage Green) | `#5B9A78` | `#6EB890` |
| `--color-lane-2` | 灰调湖青 (Dusty Teal) | `#4E8FA8` | `#64ACC7` |
| `--color-lane-3` | 暖赭石 (Warm Ochre) | `#C68B59` | `#DAA06D` |
| `--color-lane-4` | 干枯玫瑰 (Dusty Rose) | `#B36E8C` | `#CC85A3` |
| `--color-lane-5` | 薰衣草灰紫 (Soft Lavender) | `#8A76B5` | `#A38FD1` |
| `--color-lane-6` | 陶土红 (Warm Terracotta) | `#C46D65` | `#DF837B` |
| `--color-lane-7` | 沙橄榄 (Muted Olive) | `#9A8D54` | `#B5A76A` |

---

## 3. 字体排版 (Typography)

### 3.1 字体栈

```css
--font-sans: 'SF Pro Text', 'Inter', 'PingFang SC', 'Microsoft YaHei UI', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
--font-mono: 'JetBrains Mono', 'SF Mono', 'Cascadia Mono', 'Consolas', ui-monospace, monospace;
```

### 3.2 字号与字重规范

| 层级 | 字号 | 字重 | 行高 | 说明 |
|---|---|---|---|---|
| 窗口/面板标题 | `14px` | `600` | `1.35` | 顶部栏仓库名、弹窗标题 |
| 正文与列表项 | `13px` | `400 / 500` | `1.45` | 提交信息、文件列表、分支标签 |
| 辅助元信息 | `11.5px`–`12px` | `400 / 500` | `1.35` | 作者、相对时间、分支徽章、状态栏 |
| 代码 / Diff / SHA | `12px`–`12.5px` | `400` | `1.55` | `--font-mono` + `font-variant-numeric: tabular-nums` |

---

## 4. 圆角、阴影与磨砂玻璃 (Radii, Elevation & Frosted Glass)

### 4.1 圆角 (Border Radii)

| 元素类型 | 圆角 |
|---|---|
| 行内微标签 / Badge / 快捷键按键 | `6px` |
| 按钮 / 输入框 / 列表选中胶囊 | `6px`–`8px` |
| 卡片（Worktree 卡片、设置面板分组）/ 下拉菜单 | `10px` |
| 模态框 / 命令面板（`Ctrl+K` / `⌘K`） | `14px` |
| 药丸按钮 / 状态点 / 滚动条滑块 | `9999px` |

### 4.2 阴影 (Shadows)

- **Light Mode**：
  - 卡片微浮：`0 1px 3px rgba(0, 0, 0, 0.05), 0 1px 2px rgba(0, 0, 0, 0.03)`
  - 弹出菜单 / 悬浮条：`0 8px 24px rgba(0, 0, 0, 0.08), 0 1px 4px rgba(0, 0, 0, 0.04)`
  - 模态框 / 命令面板：`0 20px 48px rgba(0, 0, 0, 0.14), 0 0 0 1px rgba(0, 0, 0, 0.06)`
- **Dark Mode**：
  - 弹出层：`0 12px 32px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(255, 255, 255, 0.10)`

### 4.3 磨砂玻璃 (Frosted Glass)

用于顶部标题工具栏、命令面板、搜索浮层及右键上下文菜单：

```css
/* Light Mode */
background: rgba(255, 255, 255, 0.80);
backdrop-filter: blur(20px) saturate(180%);
border-bottom: 1px solid rgba(0, 0, 0, 0.06);

/* Dark Mode */
background: rgba(36, 36, 38, 0.80);
backdrop-filter: blur(20px) saturate(180%);
border-bottom: 1px solid rgba(255, 255, 255, 0.08);
```

---

## 5. 核心组件规范 (Component Specifications)

### 5.1 Commit Graph 密度与节点规范

- **行高红线**：Commit Graph 列表行高严格控制在 **`32px–36px`**（默认 `34px`，紧凑模式 `32px`，舒适模式 `36px`）。禁止因多行文本撑高单行。
- **泳道几何**：
  - 泳道水平间距 `16px`–`18px`，线条宽度 `2px`，圆滑三次贝塞尔曲线连接父子提交。
  - 普通提交节点半径 `4px`；`HEAD` 当前检出节点半径 `5.5px` 并附带半透明外圈光环。
- **Ref 标签（分支 / Tag）**：
  - 高度 `20px`，左右内边距 `7px`，圆角 `6px`。
  - 当前检出分支采用对应泳道实心填充或高对比描边；远端分支采用柔和浅底标签。

### 5.2 WIP（Working Tree）行规范

- **位置**：始终置顶于当前所在分支泳道（位于 `HEAD` 之上）。
- **视觉样式**：
  - 连接线使用 **虚线（`stroke-dasharray: 3 3`）** 连接到 `HEAD` 节点。
  - WIP 节点为空心圆环（或带微弱呼吸环），使用 `--color-warning` 或当前分支泳道色提示未提交状态。
- **信息展示**：清晰展示已暂存（Staged）与未暂存（Unstaged）文件数量徽标；当存在多 Worktree 未提交改动时，通过独立 Worktree WIP 泳道挂载到对应基础提交上，避免与当前主工作区混淆。

### 5.3 Worktree 卡片规范

- **容器**：纯白凸起卡片（Light: `#FFFFFF` / Dark: `#2C2C2E`），圆角 `10px`，`1px solid var(--color-border)`，内边距 `10px 12px`。
- **卡片内容结构**：
  1. **顶部行**：Worktree 分支名胶囊 + 状态标识（当前活跃 `Active` / 脏工作区文件数 / 锁定标识）。
  2. **路径行**：单行截断的本地路径（`11.5px`，`--color-fg-muted`，`font-mono`），悬停显示完整路径 Tooltip。
  3. **快捷操作区**（悬停显隐或右侧微图标）：切换进入该 Worktree、在系统文件管理器/终端中打开、移除 Worktree。
