use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Component, Path, PathBuf};

/// Metadata for a discovered Python agent file.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PythonAgentInfo {
    /// Agent name: filename without the `.py` extension.
    pub name: String,
    /// Absolute path to the `.py` file.
    pub path: String,
    /// Filename with extension, e.g. `my_agent.py`.
    pub filename: String,
}

/// Returns the path to `~/.tricki/agents/`, creating it if absent.
fn agents_dir() -> Result<PathBuf, String> {
    let home = dirs_next::home_dir()
        .ok_or_else(|| "cannot determine home directory".to_string())?;
    let dir = home.join(".tricki").join("agents");
    if !dir.exists() {
        fs::create_dir_all(&dir)
            .map_err(|e| format!("failed to create agents directory: {e}"))?;
    }
    Ok(dir)
}

/// Result of a command that writes a file the user picked in a native dialog.
#[derive(Debug, PartialEq, Serialize)]
#[serde(tag = "status", rename_all = "camelCase")]
pub enum FileOutcome {
    Saved { path: String },
    /// The user closed the dialog or declined to overwrite. Nothing was written.
    Cancelled,
}

/// Path of the agent called `name` (file name without `.py`) inside
/// `~/.tricki/agents/`. Names come from the webview, so anything that would
/// resolve outside that directory is rejected.
pub fn resolve_agent(name: &str) -> Result<PathBuf, String> {
    check_agent_name(name)?;
    resolve_agent_in(&agents_dir()?, name)
}

fn check_agent_name(name: &str) -> Result<(), String> {
    let mut parts = Path::new(name).components();
    let single = matches!((parts.next(), parts.next()), (Some(Component::Normal(_)), None));
    // Backslashes are separators on Windows only; reject them everywhere.
    if !single || name.contains(['/', '\\']) {
        return Err(format!("invalid agent name (path not allowed): {name:?}"));
    }
    Ok(())
}

fn resolve_agent_in(dir: &Path, name: &str) -> Result<PathBuf, String> {
    let path = dir.join(format!("{name}.py"));
    let real = path.canonicalize().map_err(|e| format!("agent {name:?} not found: {e}"))?;
    let real_dir = dir.canonicalize().map_err(|e| format!("agents directory: {e}"))?;
    if !real.starts_with(&real_dir) || !real.is_file() {
        return Err(format!("agent {name:?} resolves to a path outside the agents directory"));
    }
    Ok(path)
}

const AGENT_TEMPLATE: &str = include_str!("../../../../../docs/agent-template.py");

/// Copies the bundled agent template to `~/.tricki/agents/agent-template.py`.
/// Returns the absolute path to the written file.
pub fn copy_template() -> Result<String, String> {
    let dir = agents_dir()?;
    let dest = dir.join("agent-template.py");
    fs::write(&dest, AGENT_TEMPLATE)
        .map_err(|e| format!("failed to write template: {e}"))?;
    Ok(dest.to_string_lossy().into_owned())
}

/// Returns the absolute path to `~/.tricki/agents/` as a string.
pub fn get_agents_dir_path() -> Result<String, String> {
    agents_dir().map(|p| p.to_string_lossy().into_owned())
}

/// Copies the `.py` file at `source` into `~/.tricki/agents/`. `confirm_overwrite`
/// is asked only when an agent with the same file name already exists.
pub fn import_agent(
    source: &Path,
    confirm_overwrite: impl FnOnce(&str) -> bool,
) -> Result<FileOutcome, String> {
    import_agent_into(&agents_dir()?, source, confirm_overwrite)
}

fn import_agent_into(
    dir: &Path,
    source: &Path,
    confirm_overwrite: impl FnOnce(&str) -> bool,
) -> Result<FileOutcome, String> {
    if source.extension().and_then(|e| e.to_str()) != Some("py") {
        return Err("only .py files are supported".to_string());
    }
    let filename = source
        .file_name()
        .and_then(|n| n.to_str())
        .ok_or_else(|| "invalid filename".to_string())?;
    let dest = dir.join(filename);
    let saved = FileOutcome::Saved { path: dest.to_string_lossy().into_owned() };

    if dest.exists() {
        // Copying a file onto itself would truncate it.
        if dest.canonicalize().ok() == source.canonicalize().ok() {
            return Ok(saved);
        }
        if !confirm_overwrite(filename) {
            return Ok(FileOutcome::Cancelled);
        }
    }
    fs::copy(source, &dest).map_err(|e| format!("failed to copy agent: {e}"))?;
    Ok(saved)
}

/// Writes the bundled agent template to the given `dest`.
pub fn save_template_to(dest: &Path) -> Result<FileOutcome, String> {
    fs::write(dest, AGENT_TEMPLATE).map_err(|e| format!("failed to write template: {e}"))?;
    Ok(FileOutcome::Saved { path: dest.to_string_lossy().into_owned() })
}

/// Scans `~/.tricki/agents/` for `.py` files and returns their metadata.
/// Creates the directory if it does not exist.
pub fn list_agents() -> Result<Vec<PythonAgentInfo>, String> {
    let dir = agents_dir()?;

    let entries = fs::read_dir(&dir)
        .map_err(|e| format!("failed to read agents directory: {e}"))?;

    let mut agents = Vec::new();
    for entry in entries.flatten() {
        let path = entry.path();
        if path.extension().and_then(|e| e.to_str()) == Some("py") {
            let filename = path
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or("")
                .to_string();
            let name = path
                .file_stem()
                .and_then(|n| n.to_str())
                .unwrap_or("")
                .to_string();
            agents.push(PythonAgentInfo {
                name,
                path: path.to_string_lossy().into_owned(),
                filename,
            });
        }
    }

    agents.sort_by(|a, b| a.name.cmp(&b.name));
    Ok(agents)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn agents_dir_with(files: &[&str]) -> tempfile::TempDir {
        let dir = tempfile::tempdir().unwrap();
        for name in files {
            fs::write(dir.path().join(name), "old").unwrap();
        }
        dir
    }

    #[test]
    fn resolves_an_agent_inside_the_directory() {
        let dir = agents_dir_with(&["my bot.v2.py"]);
        assert!(check_agent_name("my bot.v2").is_ok());
        assert_eq!(resolve_agent_in(dir.path(), "my bot.v2").unwrap(), dir.path().join("my bot.v2.py"));
        assert!(resolve_agent_in(dir.path(), "missing").is_err());
    }

    #[test]
    fn names_that_are_paths_are_rejected() {
        for name in ["", ".", "..", "../../etc/x", "a/b", "/etc/x", "..\\x", "C:\\x", "bot/"] {
            assert!(resolve_agent(name).is_err(), "{name:?} must be rejected");
        }
    }

    #[cfg(unix)]
    #[test]
    fn a_symlink_out_of_the_directory_is_rejected() {
        let outside = agents_dir_with(&["evil.py"]);
        let dir = agents_dir_with(&[]);
        std::os::unix::fs::symlink(outside.path().join("evil.py"), dir.path().join("link.py")).unwrap();
        let err = resolve_agent_in(dir.path(), "link").unwrap_err();
        assert!(err.contains("outside"), "{err}");
    }

    #[test]
    fn import_overwrites_only_after_confirmation() {
        let dir = agents_dir_with(&["bot.py"]);
        let source_dir = agents_dir_with(&[]);
        let source = source_dir.path().join("bot.py");
        fs::write(&source, "new").unwrap();
        let installed = || fs::read_to_string(dir.path().join("bot.py")).unwrap();

        assert_eq!(import_agent_into(dir.path(), &source, |_| false), Ok(FileOutcome::Cancelled));
        assert_eq!(installed(), "old");

        assert!(import_agent_into(dir.path(), &source, |name| name == "bot.py").is_ok());
        assert_eq!(installed(), "new");
    }

    #[test]
    fn importing_an_installed_agent_keeps_its_content() {
        let dir = agents_dir_with(&["bot.py"]);
        let same = dir.path().join("bot.py");
        assert!(import_agent_into(dir.path(), &same, |_| panic!("no confirmation needed")).is_ok());
        assert_eq!(fs::read_to_string(same).unwrap(), "old");
    }
}
