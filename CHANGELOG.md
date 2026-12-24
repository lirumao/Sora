# Changelog

All notable changes to **Sora** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-12-24

### Added
- **Project Identity**: Initialized **Sora** (`sora` v0.1.0) as a Windows-first, cross-platform desktop Git client built on Tauri 2, Vue 3, TypeScript, and Rust, forked with appreciation from `ftuyama/git-light`.
- **Design System Specification**: Added [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md) defining the Apple Minimalist Pure White palette (`#FFFFFF` canvas, `#F7F7F8` secondary panels, `#007AFF` primary accent), Dark Mode tokens (`#1C1C1E`), 8-color Morandi branch lane palette, frosted glass surfaces, `32px–36px` Commit Graph row density, WIP row rules, and Worktree card specs.
- **Engineering & Collaboration Docs**: Added formal Chinese-first [`README.md`](README.md) with concise English overview and updated [`AGENTS.md`](AGENTS.md) covering architecture boundaries, UI redlines, Git/Conventional Commit standards, and multi-subagent Worktree workflows.
- **CI/CD Pipelines**:
  - Added `.github/workflows/ci.yml` for automated Frontend (`typecheck`, `test`, `build`) and Rust (`cargo check`, `cargo test`, `cargo clippy -- -D warnings`) checks on `push` to `main` and `pull_request`.
  - Added `.github/workflows/release.yml` for Windows NSIS (`.exe`) automated builds on `v*` tag pushes and `workflow_dispatch`, with optional conditional `signtool.exe` code signing via `WINDOWS_CERTIFICATE_BASE64` / `WINDOWS_CERTIFICATE_PASSWORD` secrets and `softprops/action-gh-release@v2` publishing.
- **Security & Certificate Hygiene**: Hardened `.gitignore` to exclude `local-certs/`, `*.pfx`, `*.key`, `*.p12`, and `*.cer` so code-signing private keys and archives are never committed.

### Removed
- Removed upstream-only CI/security workflows (`scorecard.yml`, `winget.yml`, `zizmor.yml`, `fuzz.yml`, `dependency-review.yml`) and `.sonarcloud.properties`.
