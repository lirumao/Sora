<h1 align="center">Sora</h1>

<p align="center">
  <b>极简纯白桌面 Git 客户端 · Minimalist Pure-White Desktop Git Client</b><br>
  基于 Tauri 2 + Vue 3 + TypeScript + Rust 构建 — 专为 Windows 打磨，兼顾跨平台体验。<br>
  零账号、零遥测、原生调用本地 Git。
</p>

<p align="center">
  <a href="https://github.com/lirumao/Sora/releases/latest"><img alt="Latest Release" src="https://img.shields.io/github/v/release/lirumao/Sora?style=flat-square&color=007AFF"></a>
  <a href="https://github.com/lirumao/Sora/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/lirumao/Sora/ci.yml?style=flat-square&label=CI"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-34C759?style=flat-square"></a>
  <img alt="Platform: Windows · macOS · Linux" src="https://img.shields.io/badge/Windows%20·%20macOS%20·%20Linux-Tauri%202-1D1D1F?style=flat-square">
</p>

---

## 产品简介 (Overview)

**Sora** 是一款追求极简视觉秩序与工程效率的桌面端 Git 客户端。它摒弃传统 Git 工具杂乱厚重的深色堆砌，采用 **Apple Minimalist Pure White（苹果极简纯白美学）**，将提交图谱（Commit Graph）、分支/Worktree 管理、工作区暂存、Diff 审阅与冲突解决整合进安静、通透、低噪点的工作台。

> **English Overview:**  
> **Sora** is a fast, local-first, open-source desktop Git client built with **Tauri 2, Vue 3, TypeScript, and Rust** (Windows-first, cross-platform). Featuring an Apple-inspired pure-white `#FFFFFF` / `#F7F7F8` design system, an 8-color Morandi commit graph, first-class Git Worktree cards and WIP lanes, three-way conflict resolution, hunk staging, and a `Ctrl+K` / `⌘K` command palette — with zero accounts, zero telemetry, and direct local `git` execution.

---

## 核心特性 (Highlights)

### 1. Apple Minimalist Pure White 设计系统
- **纯白呼吸感**：`#FFFFFF` 主画布 + `#F7F7F8` 次级侧栏 + `#007AFF` Apple System Blue 主强调色，配合发丝线边框与顶部磨砂玻璃工具栏。
- **8 色莫兰迪分支色板**：提交图谱泳道采用柔和低饱和莫兰迪配色，长时间查看复杂分支拓扑依然舒适清晰。
- **深浅色无缝切换**：支持 Pure White 浅色与 `#1C1C1E` 深色模式，详情规范见 [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md)。

### 2. 高密度 Commit Graph 与 WIP 实时工作流
- **精准行高控制**：`32px–36px` 紧凑行高与 `tabular-nums` 等宽元信息对齐，一眼扫清提交历史。
- **WIP 置顶节点**：未暂存/已暂存改动以虚线与空心节点实时置顶于当前分支，随时点击审阅工作区变更。
- **强力历史操作**：支持交互式变基（Interactive Rebase）、Cherry-pick、Bisect、Force-push with lease 以及安全的操作撤销/重做（Undo / Redo）。

### 3. Git Worktree 一等公民支持
- **Worktree 卡片视图**：在侧栏直观展示每个 Worktree 的分支、本地路径、脏工作区计数与快捷操作（一键切换、打开目录/终端、安全清理）。
- **Worktree WIP 泳道**：多个关联 Worktree 中的未提交改动会直接映射到图谱对应基线提交上，多任务并行一目了然。

### 4. 现代化开发工作台
- **精细化 Diff 与冲突解决**：支持行内（Inline）/ 并排（Split）/ 逐块（Hunk）暂存与丢弃、图片 Diff、行级 Blame、文件历史以及三方合并冲突工作区。
- **效率工具**：`Ctrl+K`（macOS `⌘K`）命令面板、多仓库标签页、焦点过滤（仅看我的提交 / Solo 单分支）、内置终端。
- **本地原生 Git**：直接调用你本机的 `git` 可执行文件，天然兼容你的 SSH 密钥、GPG 签名、Git Hooks 与 `.gitconfig`。

---

## Windows 下载与安装 (Download & Install)

前往 **[GitHub Releases](https://github.com/lirumao/Sora/releases/latest)** 下载最新 Windows 安装包：

| 平台 | 安装包 | 说明 |
|---|---|---|
| **Windows 10 / 11 (x64)** | `Sora_*_x64-setup.exe` | NSIS 安装包，双击运行即可安装 |

**前置依赖**：系统需已安装 Git 2.x 并加入 `PATH` 环境变量。

> **关于可选代码签名**：若下载版本使用自签名证书签名，可将配套导出的公钥证书（`.cer`）导入 Windows「受信任的根证书颁发机构（Trusted Root Certification Authorities）」，系统即可将其识别为受信任发布者；未配置签名密钥的构建同样可正常安装运行。

---

## 本地开发与构建 (Local Development & Build)

### 环境准备
- **Node.js 22+**（或 20+）
- **Rust Stable**（通过 `rustup` 安装，含 `clippy` 与 `rustfmt`）
- **Git 2.x**
- **平台构建依赖**：
  - **Windows**：Visual Studio C++ Build Tools（MSVC）+ WebView2 Runtime（Windows 11 已内置）
  - **Linux**：`libwebkit2gtk-4.1-dev libgtk-3-dev libayatana-appindicator3-dev librsvg2-dev libssl-dev`

### 常用命令

```bash
# 1. 安装前端依赖
npm install

# 2. 启动桌面端开发模式（Tauri + Vite :1420）
npm run dev

# 3. 前端校验与测试
npm run typecheck
npm run test
npm run build

# 4. Rust 后端检查、单测与 Lint
cargo check --manifest-path src-tauri/Cargo.toml
cargo test --manifest-path src-tauri/Cargo.toml
cargo clippy --manifest-path src-tauri/Cargo.toml -- -D warnings
cargo fmt --check --manifest-path src-tauri/Cargo.toml

# 5. 构建 Windows NSIS 安装包（需在 Windows 下运行）
npx tauri build --bundles nsis
```

---

## 通过 Git Tag 自动发布 (Release via Git Tag)

Sora 使用 `.github/workflows/release.yml` 在 `windows-latest` 上自动编译、测试并打包 NSIS `.exe` 安装包：

1. 在 `package.json` 中更新 `version` 字段，并运行版本同步：
   ```bash
   npm run sync-version
   ```
2. 更新 `CHANGELOG.md` 并提交变更到 `main`：
   ```bash
   git add -A
   git commit -m "chore(release): prepare v0.1.0"
   git push origin main
   ```
3. 推送 `v*` 标签触发自动发布：
   ```bash
   git tag v0.1.0
   git push origin v0.1.0
   ```
4. （可选）如需对发布包启用 Windows 代码签名，在 GitHub 仓库 `Settings -> Secrets and variables -> Actions` 中配置：
   - `WINDOWS_CERTIFICATE_BASE64`：`.pfx` 证书文件的单行 Base64 字符串
   - `WINDOWS_CERTIFICATE_PASSWORD`：`.pfx` 证书密码  
   未配置上述 Secrets 时，工作流会自动跳过签名步骤并直接发布安装包；也可以在 GitHub Actions 页面通过 **Run workflow (`workflow_dispatch`)** 手动触发发布。

---

## 工程文档 (Documentation)

- [AGENTS.md](AGENTS.md) — 架构职责、UI/代码红线与多子代理协作规范
- [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) — Sora 极简纯白视觉与组件设计规范
- [CHANGELOG.md](CHANGELOG.md) — 版本变更记录
- [ARCHITECTURE.md](ARCHITECTURE.md) — 底层模块与 IPC 进程架构参考
- [DEVELOPER.md](DEVELOPER.md) — 开发者深入指南

---

## 致谢与协议 (Acknowledgments & License)

- **上游致谢**：Sora 基于优秀开源项目 [**`ftuyama/git-light`**](https://github.com/ftuyama/git-light) 演进与重塑，特此向原作者及社区贡献者致以诚挚感谢。
- **开源协议**：本项目遵循 [MIT License](LICENSE) 开源协议。
