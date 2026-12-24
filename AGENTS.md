# Sora — AI & Engineering Collaboration Guide

> **Sora** 是一个基于 **Tauri 2 + Vue 3 + TypeScript + Rust** 构建的极简纯白桌面 Git 客户端（Windows 优先，跨平台支持）。  
> 版本唯一事实源（Single Source of Truth）：`package.json`（当前基线：`0.1.0`）。

---

## 1. 架构概览与目录职责 (Architecture & Directory Layout)

Sora 采用前后端分离的 Tauri 2 桌面架构：**前端负责纯白极简 UI、状态编排与图谱/Diff 计算；Rust 后端负责所有原生 Git 子进程调用、文件系统监听与 PTY 终端**。

```text
Sora/
├── src/                        # Vue 3 + Pinia + Tailwind v4 前端应用（严禁直接调用 Git）
│   ├── App.vue                 # 主窗口根布局（标题栏、多标签页、工作区路由）
│   ├── assets/theme.css        # 全局主题令牌与基础样式
│   ├── components/             # 通用基础 UI 组件（ui/、icons/）
│   ├── composables/            # 可复用组合式逻辑
│   ├── features/               # 业务特性模块：
│   │   ├── branch-sidebar/     #   分支、Tag、Stash、Worktree 侧边栏
│   │   ├── commit-graph/       #   提交图谱、泳道渲染、WIP 节点、过滤栏
│   │   ├── working-tree/       #   暂存区、文件列表、提交表单
│   │   ├── diff/               #   Diff 查看器（Inline / Split / Hunk / Image / Blame）
│   │   ├── conflicts/          #   三方合并冲突工作区
│   │   ├── rebase/             #   交互式变基视图
│   │   ├── palette/            #   命令面板（Ctrl+K / ⌘K）
│   │   ├── search/             #   全局搜索（提交 / 文件 / 分支）
│   │   ├── terminal/           #   内置 xterm 终端面板
│   │   ├── toolbar/            #   顶部磨砂玻璃工具栏
│   │   ├── status-bar/         #   底部状态栏与后台任务提示
│   │   ├── settings/           #   偏好设置与主题配置
│   │   ├── profiles/           #   多配置文件切换
│   │   ├── startup/            #   欢迎页 / 打开或克隆仓库
│   │   └── about/              #   关于 Sora 弹窗
│   ├── lib/
│   │   ├── tauri/              # 所有 Tauri IPC 类型安全封装（invoke.ts, tauriGitService.ts）
│   │   ├── graph/              # Commit Graph 泳道布局、WIP 泳道与过滤算法（含 Vitest 单测）
│   │   ├── diff/               # Diff 解析、词级对比、语法高亮（含 Vitest 单测）
│   │   └── themes.ts           # 主题定义与解析
│   ├── locales/                # 多语言 i18n 资源
│   └── stores/                 # Pinia 状态管理（ui, repo, repoTabs, repoDiff, selection 等）
├── shared/                     # 前后端/脚本共享契约与纯逻辑
│   ├── app/metadata.ts         # 读取 package.json 元数据
│   ├── diff/                   # Patch 构建与语言猜测
│   └── git/                    # Git 操作契约、错误码、撤回策略、Model 类型
├── src-tauri/                  # Rust + Tauri 2 后端
│   ├── Cargo.toml              # Rust 依赖配置
│   ├── tauri.conf.json         # Tauri 窗口、CSP 与打包配置（Windows NSIS 等）
│   └── src/
│       ├── main.rs             # 注册 #[tauri::command] 到 generate_handler!
│       ├── git.rs              # Git 命令执行器与 GitError 定义（argv 数组）
│       ├── log.rs              # 提交历史与图谱数据解析
│       ├── refs.rs             # 分支 / Tag / Remote / Worktree / Stash 读取
│       ├── diff.rs             # 文件 Diff / Hunk / Blame 解析
│       ├── actions.rs          # 变更操作、操作日志与 Undo/Redo
│       ├── watcher.rs          # 仓库文件变化监听
│       ├── terminal.rs         # portable-pty 集成终端
│       ├── repos.rs            # 最近打开与仓库管理
│       ├── external.rs         # 外部编辑器 / 文件管理器打开
│       ├── image.rs            # 图片 Diff 资源读取
│       └── app.rs              # 应用窗口与平台集成
├── docs/
│   └── DESIGN_SYSTEM.md        # Sora 完整视觉与交互设计规范
├── scripts/                    # 版本同步、Worktree 辅助、构建校验脚本
└── .github/workflows/          # ci.yml 与 release.yml
```

### 核心架构红线

1. **前端严禁直连 Git / Shell**：UI 与 Store 必须通过 `src/lib/tauri/` 发起类型安全的 Tauri IPC 调用，不允许拼装 shell 命令。
2. **Rust 命令规范**：
   - 新增 Tauri 命令须放置于 `src-tauri/src/` 对应模块，并在 `main.rs` 的 `generate_handler!` 中注册，同时在 `src/lib/tauri/` 提供 TypeScript 包装。
   - 必须使用 `Command::new("git").args([...])` 传参数组，**严禁字符串拼接执行命令**。
   - 业务命令统一返回 `Result<T, GitError>`（`git::GitError`），不返回裸 `String`。
3. **版本同步规则**：修改版本号时仅编辑根目录 `package.json`，随后运行 `npm run sync-version`，切勿手工分散修改 `Cargo.toml` 或 `tauri.conf.json`。
4. **禁止修改生成目录**：`src-tauri/gen/`、`src-tauri/target/`、`dist/`、`node_modules/`、`worktrees/`、`local-certs/`。

---

## 2. 设计令牌与 UI 红线 (Design Tokens & UI Redlines)

所有 UI 修改必须严格遵守 [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md)：

- **极简纯白画布**：
  - Light 默认画布 `--color-app: #FFFFFF`，次级侧栏/面板 `--color-panel: #F7F7F8`，主强调色 `--color-accent: #007AFF`。
  - Dark 模式画布 `--color-app: #1C1C1E`，次级面板 `--color-panel: #242426`，主强调色 `--color-accent: #0A84FF`。
- **8 色莫兰迪分支泳道**：`--color-lane-0` 至 `--color-lane-7` 必须保持低饱和度莫兰迪色系（严禁回退为高饱和霓虹色）。
- **颜色硬编码红线**：Vue 组件与 TS 视图代码中禁止出现硬编码业务颜色（如 `#ffffff`、`#12151a`），统一使用 CSS 变量或 Tailwind 语义 Token。
- **Commit Graph 行高红线**：单行提交记录高度严格锁定在 **`32px–36px`**，保证高信息密度与呼吸感平衡。
- **WIP 节点规则**：未提交工作区变更（WIP）置顶于活跃分支，使用虚线连接线与空心节点展示，并支持多 Worktree WIP 泳道展示。
- **Worktree 卡片规范**：圆角 `10px`、`1px` 发丝线边框、清晰展示分支状态/路径/脏文件徽章与快捷动作。

---

## 3. Git 分支策略与提交规范 (Git Workflow & Conventional Commits)

### 3.1 分支策略

- `main`：主干分支，始终保持可编译、测试全绿、随时可发布状态。
- 功能与修复分支：
  - `feat/<scope>`：新功能开发
  - `fix/<scope>`：缺陷修复
  - `docs/<scope>`：文档与规范更新
  - `refactor/<scope>`：无行为变更的重构
  - `ci/<scope>` / `chore/<scope>`：CI、构建与依赖维护
- 长线并行开发使用隔离 Worktree（见第 4 节）。

### 3.2 Conventional Commits

所有提交信息须遵循 `<type>(<scope>): <subject>` 格式：

- `feat`: 新功能（例如 `feat(graph): refine morandi lane contrast`）
- `fix`: Bug 修复（例如 `fix(windows): handle worktree paths with spaces`）
- `docs`: 文档变更（例如 `docs: add DESIGN_SYSTEM.md`）
- `style`: 样式/设计令牌调整（不影响逻辑）
- `refactor`: 代码重构
- `perf`: 性能优化
- `test`: 补充或修复测试
- `ci`: GitHub Actions / 构建流水线调整
- `chore`: 杂项、版本同步

### 3.3 发布流程

1. 在 `package.json` 更新版本号并运行 `npm run sync-version`。
2. 更新 `CHANGELOG.md` 对应版本条目。
3. 执行全量本地校验命令（见第 5 节）。
4. 推送标签 `git tag vX.Y.Z && git push origin vX.Y.Z`，触发 `.github/workflows/release.yml` 自动构建 Windows NSIS `.exe` 安装包并创建 GitHub Release。

---

## 4. 多子代理与 Worktree 协作指南 (Multi-Subagent & Worktree Guide)

### 4.1 职责边界拆分

并行协作时，建议按以下文件边界划分任务，避免合并冲突：

- **UI / Design Specialist**：`src/assets/theme.css`、`src/lib/themes.ts`、`src/components/**`、`src/features/**`（非图谱算法部分）。
- **Graph & Worktree Specialist**：`src/lib/graph/**`、`src/features/commit-graph/**`、`src/features/branch-sidebar/**`、`src/stores/**`。
- **Backend / Rust Specialist**：`src-tauri/src/**`、`shared/git/**`、`src/lib/tauri/**`。
- **Engineering, Docs, Certs & CI Specialist**：`package.json`、`.gitignore`、`README.md`、`AGENTS.md`、`docs/DESIGN_SYSTEM.md`、`CHANGELOG.md`、`.github/workflows/**`、`local-certs/*`（严格 gitignored）。

### 4.2 Worktree 并行开发规范

并行任务统一在仓库根目录 `worktrees/`（已加入 `.gitignore`）中开展：

- 创建：`npm run wt:add -- <name> [--base <ref>] [--install]`
- 查看：`npm run wt:ls`
- 移除：`npm run wt:rm -- <name> [--force] [--delete-branch]`
- 清理元数据：`npm run wt:prune`

注意事项：
- 每个 Worktree 拥有独立的 `node_modules` 与 `src-tauri/target/`，**切勿**让多个 Worktree 共用同一个 `CARGO_TARGET_DIR`。
- 默认 Vite 端口 `1420` 仅允许单个 `npm run dev` 实例占用；第二套 Worktree 请使用 `VITE_USE_MOCK=true npx vite --port 1421` 预览前端。

---

## 5. 本地校验与构建命令 (Verification Commands)

提交或发布前必须确保以下检查全部通过：

### 前端 (Node 20+)

```bash
npm install
npm run dev           # 启动 Tauri + Vite 本地开发窗口
npm run typecheck     # vue-tsc 类型检查
npm run test          # Vitest 单元测试
npm run build         # 生产构建前端产物至 dist/
npm run sync-version -- --check
```

### 后端 (Rust Stable)

```bash
cargo check --manifest-path src-tauri/Cargo.toml
cargo test --manifest-path src-tauri/Cargo.toml
cargo clippy --manifest-path src-tauri/Cargo.toml -- -D warnings
cargo fmt --check --manifest-path src-tauri/Cargo.toml
```

### 打包 Windows 安装包

```bash
npx tauri build --bundles nsis
```

产物输出位于 `src-tauri/target/release/bundle/nsis/*.exe`。
