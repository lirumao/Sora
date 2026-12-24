use std::path::{Path, PathBuf};
use std::process::Stdio;

use crate::git::GitError;

fn resolve_target(repo_root: &str, path: &str) -> Result<(PathBuf, PathBuf, String), GitError> {
    let root = PathBuf::from(repo_root);
    if !root.is_dir() {
        return Err(GitError::unknown("Repository path not found.".to_string()));
    }
    let safe = crate::diff::assert_path_inside_repo(repo_root, path)?;
    let full = root.join(&safe);
    if !full.is_file() {
        return Err(GitError::unknown(format!("File not found: {safe}")));
    }
    Ok((root, full, safe))
}

fn env_value(name: &str) -> Option<String> {
    std::env::var(name)
        .ok()
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty())
}

async fn git_config_get(cwd: &Path, key: &str) -> Option<String> {
    let output = tokio::process::Command::new("git")
        .args(["config", "--get", key])
        .current_dir(cwd)
        .stdin(Stdio::null())
        .output()
        .await
        .ok()?;
    if !output.status.success() {
        return None;
    }
    let value = String::from_utf8_lossy(&output.stdout).trim().to_string();
    (!value.is_empty()).then_some(value)
}

/// Mirrors git's editor precedence: GIT_EDITOR, core.editor, VISUAL, EDITOR.
async fn resolve_editor(cwd: &Path) -> Option<String> {
    if let Some(editor) = env_value("GIT_EDITOR") {
        return Some(editor);
    }
    if let Some(editor) = git_config_get(cwd, "core.editor").await {
        return Some(editor);
    }
    if let Some(editor) = env_value("VISUAL") {
        return Some(editor);
    }
    env_value("EDITOR")
}

async fn resolve_merge_tool(cwd: &Path, override_tool: Option<&str>) -> Option<String> {
    if let Some(tool) = override_tool.map(str::trim).filter(|tool| !tool.is_empty()) {
        return Some(tool.to_string());
    }
    if let Some(tool) = git_config_get(cwd, "merge.tool").await {
        return Some(tool);
    }
    if let Some(tool) = git_config_get(cwd, "merge.guitool").await {
        return Some(tool);
    }
    None
}

async fn resolve_diff_tool(cwd: &Path, override_tool: Option<&str>) -> Option<String> {
    if let Some(tool) = override_tool.map(str::trim).filter(|tool| !tool.is_empty()) {
        return Some(tool.to_string());
    }
    for key in ["diff.tool", "diff.guitool", "merge.tool", "merge.guitool"] {
        if let Some(tool) = git_config_get(cwd, key).await {
            return Some(tool);
        }
    }
    None
}

fn editor_command(editor: &str, file: &Path) -> tokio::process::Command {
    #[cfg(not(target_os = "windows"))]
    {
        let mut command = tokio::process::Command::new("sh");
        command
            .arg("-c")
            .arg(format!("{editor} \"$@\""))
            .arg("sh")
            .arg(file);
        command
    }
    #[cfg(target_os = "windows")]
    {
        let mut command = tokio::process::Command::new("cmd");
        command
            .arg("/C")
            .arg(format!("{editor} \"{}\"", file.display()));
        command
    }
}

fn default_editor_command(file: &Path) -> tokio::process::Command {
    #[cfg(target_os = "macos")]
    {
        let mut command = tokio::process::Command::new("open");
        command.arg("-t").arg(file);
        command
    }
    #[cfg(target_os = "windows")]
    {
        let mut command = tokio::process::Command::new("notepad");
        command.arg(file);
        command
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        let mut command = tokio::process::Command::new("xdg-open");
        command.arg(file);
        command
    }
}

async fn spawn_detached(mut command: tokio::process::Command, what: &str) -> Result<(), String> {
    let mut child = command
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|error| format!("Could not open {what}: {error}"))?;
    tokio::spawn(async move {
        let _ = child.wait().await;
    });
    Ok(())
}

fn validate_external_url(url: &str) -> Result<&str, String> {
    let trimmed = url.trim();
    let lower = trimmed.to_ascii_lowercase();
    let allowed = lower.starts_with("https://")
        || lower.starts_with("http://")
        || lower.starts_with("mailto:");
    if trimmed.is_empty() || trimmed.chars().any(char::is_control) || !allowed {
        return Err("Unsupported link.".to_string());
    }
    Ok(trimmed)
}

/// Open an external http(s)/mailto link in the system browser/mail client.
#[tauri::command]
pub async fn open_external_url(url: String) -> Result<(), String> {
    let target = validate_external_url(&url)?.to_string();
    tokio::task::spawn_blocking(move || open::that_detached(target))
        .await
        .map_err(|_| "Could not open link.".to_string())?
        .map_err(|error| format!("Could not open link: {error}"))
}

/// Open a local file or directory with the system default application.
#[tauri::command]
pub async fn open_local_path(path: String) -> Result<(), String> {
    let trimmed = path.trim();
    if trimmed.is_empty() || trimmed.contains('\0') {
        return Err("Could not open path.".to_string());
    }
    let target = match tokio::fs::canonicalize(trimmed)
        .await
        .map(crate::git::normalize_canonical)
    {
        Ok(target) => target,
        Err(_) => return Err("Could not open path.".to_string()),
    };
    tokio::task::spawn_blocking(move || open::that_detached(target))
        .await
        .map_err(|_| "Could not open path.".to_string())?
        .map_err(|error| format!("Could not open path: {error}"))
}

#[tauri::command]
pub async fn git_open_in_editor(repo_root: String, path: String) -> Result<(), String> {
    let (root, full, _) = resolve_target(&repo_root, &path).map_err(|error| error.message)?;
    let command = match resolve_editor(&root).await {
        Some(editor) => editor_command(&editor, &full),
        None => default_editor_command(&full),
    };
    spawn_detached(command, "editor").await
}

#[tauri::command]
pub async fn git_open_merge_tool(
    repo_root: String,
    path: String,
    tool: Option<String>,
) -> Result<bool, String> {
    let (root, _, safe) = resolve_target(&repo_root, &path).map_err(|error| error.message)?;
    let Some(tool) = resolve_merge_tool(&root, tool.as_deref()).await else {
        return Ok(false);
    };
    let mut command = tokio::process::Command::new("git");
    command
        .current_dir(&root)
        .arg("mergetool")
        .arg("--no-prompt")
        .arg(format!("--tool={tool}"))
        .arg("--")
        .arg(&safe);
    let mut child = command
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|error| format!("Could not open merge tool: {error}"))?;
    // A missing/broken tool makes `git mergetool` exit almost immediately;
    // catch that instead of reporting success and leaving the user with nothing.
    for _ in 0..2 {
        tokio::time::sleep(std::time::Duration::from_millis(100)).await;
        match child.try_wait() {
            Ok(Some(status)) => return Ok(status.success()),
            Ok(None) => {}
            Err(_) => return Ok(false),
        }
    }
    tokio::spawn(async move {
        let _ = child.wait().await;
    });
    Ok(true)
}

#[tauri::command]
pub async fn git_open_diff_tool(
    repo_root: String,
    path: String,
    staged: bool,
    tool: Option<String>,
) -> Result<(), String> {
    let (root, _, safe) = resolve_target(&repo_root, &path).map_err(|error| error.message)?;
    let Some(tool) = resolve_diff_tool(&root, tool.as_deref()).await else {
        return Err(
            "No external diff tool configured. Set git config diff.tool to enable this action."
                .to_string(),
        );
    };
    let mut command = tokio::process::Command::new("git");
    command
        .current_dir(&root)
        .arg("difftool")
        .arg("--no-prompt")
        .arg(format!("--tool={tool}"));
    if staged {
        command.arg("--staged");
    }
    command.arg("--").arg(&safe);
    let mut child = command
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|error| format!("Could not open diff tool: {error}"))?;
    for _ in 0..2 {
        tokio::time::sleep(std::time::Duration::from_millis(100)).await;
        match child.try_wait() {
            Ok(Some(status)) if status.success() => return Ok(()),
            Ok(Some(_)) => return Err(format!("Could not open diff tool: {tool}")),
            Ok(None) => {}
            Err(_) => return Err("Could not open diff tool".to_string()),
        }
    }
    tokio::spawn(async move {
        let _ = child.wait().await;
    });
    Ok(())
}

#[derive(Debug, Clone, PartialEq, Eq)]
enum EditorPreset {
    Vscode,
    Cursor,
    Custom(String),
}

async fn canonicalize_existing_path(path: &str) -> Result<PathBuf, String> {
    let trimmed = path.trim();
    if trimmed.is_empty() || trimmed.contains('\0') {
        return Err("Invalid path.".to_string());
    }
    tokio::fs::canonicalize(trimmed)
        .await
        .map(crate::git::normalize_canonical)
        .map_err(|_| "Path does not exist.".to_string())
}

fn resolve_editor_preset(preset: &str, custom_path: Option<&str>) -> Result<EditorPreset, String> {
    match preset.trim().to_ascii_lowercase().as_str() {
        "vscode" => Ok(EditorPreset::Vscode),
        "cursor" => Ok(EditorPreset::Cursor),
        "custom" => {
            let raw = custom_path.ok_or_else(|| "Custom editor path is required.".to_string())?;
            if raw.chars().any(char::is_control) {
                return Err("Custom editor path contains invalid characters.".to_string());
            }
            let trimmed = raw.trim();
            if trimmed.is_empty() {
                return Err("Custom editor path is required.".to_string());
            }
            Ok(EditorPreset::Custom(trimmed.to_string()))
        }
        other => Err(format!("Unsupported editor preset: {other}")),
    }
}

#[cfg_attr(not(target_os = "windows"), allow(unused_variables))]
fn preset_program_candidates(preset: &EditorPreset, local_app_data: Option<&str>) -> Vec<PathBuf> {
    match preset {
        EditorPreset::Vscode => {
            #[cfg(target_os = "windows")]
            {
                let mut candidates = vec![PathBuf::from("code"), PathBuf::from("code.cmd")];
                if let Some(dir) = local_app_data.map(str::trim).filter(|s| !s.is_empty()) {
                    candidates.push(
                        PathBuf::from(dir)
                            .join("Programs")
                            .join("Microsoft VS Code")
                            .join("Code.exe"),
                    );
                }
                candidates.push(PathBuf::from(
                    r"C:\Program Files\Microsoft VS Code\Code.exe",
                ));
                candidates
            }
            #[cfg(target_os = "macos")]
            {
                vec![
                    PathBuf::from("code"),
                    PathBuf::from(
                        "/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code",
                    ),
                ]
            }
            #[cfg(all(unix, not(target_os = "macos")))]
            {
                vec![PathBuf::from("code")]
            }
        }
        EditorPreset::Cursor => {
            #[cfg(target_os = "windows")]
            {
                let mut candidates = vec![PathBuf::from("cursor"), PathBuf::from("cursor.cmd")];
                if let Some(dir) = local_app_data.map(str::trim).filter(|s| !s.is_empty()) {
                    candidates.push(
                        PathBuf::from(dir)
                            .join("Programs")
                            .join("cursor")
                            .join("Cursor.exe"),
                    );
                }
                candidates
            }
            #[cfg(target_os = "macos")]
            {
                vec![
                    PathBuf::from("cursor"),
                    PathBuf::from("/Applications/Cursor.app/Contents/Resources/app/bin/cursor"),
                ]
            }
            #[cfg(all(unix, not(target_os = "macos")))]
            {
                vec![PathBuf::from("cursor")]
            }
        }
        EditorPreset::Custom(path) => vec![PathBuf::from(path)],
    }
}

fn build_command(program: &std::ffi::OsStr) -> tokio::process::Command {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        let mut command = std::process::Command::new(program);
        command.creation_flags(CREATE_NO_WINDOW);
        tokio::process::Command::from(command)
    }
    #[cfg(not(target_os = "windows"))]
    {
        tokio::process::Command::new(program)
    }
}

fn build_editor_command(program: &Path, target: &Path) -> tokio::process::Command {
    #[cfg(target_os = "macos")]
    {
        if program
            .extension()
            .and_then(|ext| ext.to_str())
            .is_some_and(|ext| ext.eq_ignore_ascii_case("app"))
            && program.is_dir()
        {
            let mut command = build_command(std::ffi::OsStr::new("open"));
            command.arg("-a").arg(program).arg(target);
            return command;
        }
    }
    let mut command = build_command(program.as_os_str());
    command.arg(target);
    command
}

async fn spawn_detached_io(mut command: tokio::process::Command) -> Result<(), std::io::Error> {
    let mut child = command
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()?;
    tokio::spawn(async move {
        let _ = child.wait().await;
    });
    Ok(())
}

/// Open a local file or directory in the user's configured external editor.
#[tauri::command]
pub async fn open_in_external_editor(
    path: String,
    editor_preset: String,
    custom_path: Option<String>,
) -> Result<(), String> {
    let target = canonicalize_existing_path(&path).await?;
    let preset = resolve_editor_preset(&editor_preset, custom_path.as_deref())?;
    let local_app_data = env_value("LOCALAPPDATA");
    let candidates = preset_program_candidates(&preset, local_app_data.as_deref());

    let mut last_error: Option<String> = None;
    for candidate in candidates {
        // Skip explicit filesystem fallbacks that do not exist on disk.
        if candidate.is_absolute() && !candidate.exists() {
            continue;
        }
        let command = build_editor_command(&candidate, &target);
        match spawn_detached_io(command).await {
            Ok(()) => return Ok(()),
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => {
                last_error = Some(error.to_string());
            }
            Err(error) => {
                return Err(format!("Could not open external editor: {error}"));
            }
        }
    }

    Err(match last_error {
        Some(error) => format!("Could not open external editor: {error}"),
        None => "Could not find the configured external editor.".to_string(),
    })
}

/// Open a local file or directory in the system file explorer.
#[tauri::command]
pub async fn open_in_file_explorer(path: String) -> Result<(), String> {
    let target = canonicalize_existing_path(&path).await?;
    let is_dir = tokio::fs::metadata(&target)
        .await
        .map(|meta| meta.is_dir())
        .unwrap_or(false);

    #[cfg(target_os = "windows")]
    let command = {
        let mut cmd = build_command(std::ffi::OsStr::new("explorer.exe"));
        if is_dir {
            cmd.arg(&target);
        } else {
            cmd.arg(format!("/select,{}", target.display()));
        }
        cmd
    };

    #[cfg(target_os = "macos")]
    let command = {
        let mut cmd = build_command(std::ffi::OsStr::new("open"));
        if is_dir {
            cmd.arg(&target);
        } else {
            cmd.arg("-R").arg(&target);
        }
        cmd
    };

    #[cfg(all(unix, not(target_os = "macos")))]
    let command = {
        let open_target = if is_dir {
            target.as_path()
        } else {
            target.parent().unwrap_or(target.as_path())
        };
        let mut cmd = build_command(std::ffi::OsStr::new("xdg-open"));
        cmd.arg(open_target);
        cmd
    };

    spawn_detached(command, "file explorer").await
}

#[cfg(test)]
mod tests {
    use super::{
        canonicalize_existing_path, preset_program_candidates, resolve_editor_preset,
        validate_external_url, EditorPreset,
    };
    use std::path::PathBuf;

    #[test]
    fn external_urls_are_limited_to_web_and_mail() {
        assert!(validate_external_url("https://example.com/a").is_ok());
        assert!(validate_external_url("http://example.com").is_ok());
        assert!(validate_external_url("mailto:dev@example.com").is_ok());
        assert!(validate_external_url("file:///etc/passwd").is_err());
        assert!(validate_external_url("javascript:alert(1)").is_err());
        assert!(validate_external_url("https://example.com/\nnext").is_err());
    }

    #[test]
    fn editor_preset_resolution_validates_presets_and_custom_paths() {
        assert_eq!(
            resolve_editor_preset("vscode", None),
            Ok(EditorPreset::Vscode)
        );
        assert_eq!(
            resolve_editor_preset("  Cursor ", None),
            Ok(EditorPreset::Cursor)
        );
        assert_eq!(
            resolve_editor_preset("custom", Some("  /usr/bin/nvim  ")),
            Ok(EditorPreset::Custom("/usr/bin/nvim".to_string()))
        );
        assert!(resolve_editor_preset("custom", None).is_err());
        assert!(resolve_editor_preset("custom", Some("   ")).is_err());
        assert!(resolve_editor_preset("custom", Some("/bin/ed\0")).is_err());
        assert!(resolve_editor_preset("custom", Some("/bin/ed\n")).is_err());
        assert!(resolve_editor_preset("sublime", None).is_err());
    }

    #[test]
    fn preset_candidates_resolve_for_custom_and_builtin() {
        let custom = EditorPreset::Custom("/opt/My Editor/editor".to_string());
        assert_eq!(
            preset_program_candidates(&custom, None),
            vec![PathBuf::from("/opt/My Editor/editor")]
        );
        let vscode =
            preset_program_candidates(&EditorPreset::Vscode, Some(r"C:\Users\me\AppData\Local"));
        assert!(!vscode.is_empty());
        assert_eq!(vscode[0], PathBuf::from("code"));
        let cursor =
            preset_program_candidates(&EditorPreset::Cursor, Some(r"C:\Users\me\AppData\Local"));
        assert!(!cursor.is_empty());
        assert_eq!(cursor[0], PathBuf::from("cursor"));
    }

    #[tokio::test]
    async fn canonicalize_existing_path_rejects_empty_nul_and_missing() {
        assert!(canonicalize_existing_path("").await.is_err());
        assert!(canonicalize_existing_path("   ").await.is_err());
        assert!(canonicalize_existing_path("/tmp/foo\0bar").await.is_err());
        assert!(
            canonicalize_existing_path("/definitely/missing/path/sora-test-12345")
                .await
                .is_err()
        );
    }

    #[tokio::test]
    async fn canonicalize_existing_path_handles_spaces_in_directory_names() {
        let dir = tempfile::tempdir().expect("create tempdir");
        let spaced = dir.path().join("my repo with spaces");
        std::fs::create_dir_all(&spaced).expect("create spaced dir");
        let resolved = canonicalize_existing_path(spaced.to_str().unwrap())
            .await
            .expect("should resolve existing dir with spaces");
        assert!(resolved.is_dir());
        assert!(resolved.ends_with("my repo with spaces"));
    }
}
