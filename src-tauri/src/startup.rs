//! Programs that start with Windows. Turning one off writes the same
//! "StartupApproved" flag the Task Manager uses, so it is reversible and the
//! program's own entry is left alone.

use serde::Serialize;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};
use winreg::enums::{HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE, KEY_READ, KEY_SET_VALUE, REG_BINARY};
use winreg::{RegKey, RegValue};

const RUN: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
const RUN32: &str = r"Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Run";
const APPROVED: &str = r"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved";
static NEXT_BACKUP: AtomicU64 = AtomicU64::new(0);

struct EntryId<'a> {
    machine: bool,
    sub: &'a str,
    name: &'a str,
}

fn parse_id(id: &str) -> Result<EntryId<'_>, String> {
    let mut parts = id.splitn(3, '|');
    let machine = match parts.next() {
        Some("0") => false,
        Some("1") => true,
        _ => return Err("badStartupId".into()),
    };
    let (Some(sub), Some(name)) = (parts.next(), parts.next()) else {
        return Err("badStartupId".into());
    };
    if name.is_empty()
        || name.contains('\0')
        || !["Run", "Run32", "StartupFolder"].contains(&sub)
        || (sub == "Run32" && !machine)
    {
        return Err("badStartupId".into());
    }
    if sub == "StartupFolder"
        && (name.contains(['\\', '/', ':'])
            || name == "."
            || name == ".."
            || name.ends_with(['.', ' ']))
    {
        return Err("badStartupId".into());
    }
    Ok(EntryId { machine, sub, name })
}

#[derive(Serialize)]
pub struct Item {
    pub id: String,
    name: String,
    pub command: String,
    /// "user", "machine", "machine32", "folder" or "folderAll".
    location: &'static str,
    enabled: bool,
    /// Changing it needs administrator rights.
    admin: bool,
}

fn hive(machine: bool) -> RegKey {
    RegKey::predef(if machine {
        HKEY_LOCAL_MACHINE
    } else {
        HKEY_CURRENT_USER
    })
}

/// Missing flag = enabled; otherwise an even first byte means enabled.
fn approved(machine: bool, sub: &str, name: &str) -> bool {
    hive(machine)
        .open_subkey(format!(r"{APPROVED}\{sub}"))
        .and_then(|k| k.get_raw_value(name))
        .map(|v| v.bytes.first().map_or(true, |b| b & 1 == 0))
        .unwrap_or(true)
}

fn startup_folder(machine: bool) -> PathBuf {
    let (var, tail) = if machine {
        (
            "ProgramData",
            r"Microsoft\Windows\Start Menu\Programs\StartUp",
        )
    } else {
        ("APPDATA", r"Microsoft\Windows\Start Menu\Programs\Startup")
    };
    std::env::var_os(var)
        .map(PathBuf::from)
        .unwrap_or_default()
        .join(tail)
}

pub fn list() -> Vec<Item> {
    let mut items = Vec::new();
    for (machine, path, sub, location) in [
        (false, RUN, "Run", "user"),
        (true, RUN, "Run", "machine"),
        (true, RUN32, "Run32", "machine32"),
    ] {
        let Ok(key) = hive(machine).open_subkey_with_flags(path, KEY_READ) else {
            continue;
        };
        for (name, _) in key.enum_values().flatten() {
            let command: String = key.get_value(&name).unwrap_or_default();
            // The key's unnamed "(Default)" value is not a program.
            if name.is_empty() || command.trim().is_empty() {
                continue;
            }
            items.push(Item {
                id: format!("{}|{sub}|{name}", machine as u8),
                enabled: approved(machine, sub, &name),
                name,
                command,
                location,
                admin: machine,
            });
        }
    }
    for (machine, location) in [(false, "folder"), (true, "folderAll")] {
        let dir = startup_folder(machine);
        let Ok(entries) = std::fs::read_dir(&dir) else {
            continue;
        };
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().into_owned();
            if name.eq_ignore_ascii_case("desktop.ini") || !entry.path().is_file() {
                continue;
            }
            items.push(Item {
                id: format!("{}|StartupFolder|{name}", machine as u8),
                enabled: approved(machine, "StartupFolder", &name),
                command: entry.path().display().to_string(),
                name,
                location,
                admin: machine,
            });
        }
    }
    items.sort_by_key(|i| i.name.to_lowercase());
    items
}

/// 12 bytes: 2 = enabled, 3 = disabled followed by the time it was disabled.
fn flag(enabled: bool) -> Vec<u8> {
    let mut bytes = vec![0u8; 12];
    if enabled {
        bytes[0] = 2;
    } else {
        bytes[0] = 3;
        // FILETIME: 100 ns ticks since 1601.
        let since_unix = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default();
        let ticks = since_unix.as_nanos() as u64 / 100 + 116_444_736_000_000_000;
        bytes[4..].copy_from_slice(&ticks.to_le_bytes());
    }
    bytes
}

pub fn set(id: &str, enabled: bool) -> Result<(), String> {
    let EntryId { machine, sub, name } = parse_id(id)?;
    if machine && !crate::win::is_admin() {
        return Err("needsAdmin".into());
    }
    let (key, _) = hive(machine)
        .create_subkey(format!(r"{APPROVED}\{sub}"))
        .map_err(|e| e.to_string())?;
    key.set_raw_value(
        name,
        &RegValue {
            bytes: flag(enabled),
            vtype: REG_BINARY,
        },
    )
    .map_err(|e| e.to_string())
}

#[derive(Serialize)]
pub struct Removed {
    backup: String,
    warning: Option<String>,
}

fn backup_dir(base: &Path) -> Result<PathBuf, String> {
    std::fs::create_dir_all(base).map_err(|e| e.to_string())?;
    let ticks = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_nanos();
    let directory = base.join(format!(
        "{ticks}-{}",
        NEXT_BACKUP.fetch_add(1, Ordering::Relaxed)
    ));
    std::fs::create_dir(&directory).map_err(|e| e.to_string())?;
    Ok(directory)
}

fn raw_backup(value: &RegValue) -> serde_json::Value {
    serde_json::json!({ "type": format!("{:?}", value.vtype), "bytes": value.bytes })
}

fn remove_approval(hive: &RegKey, approved_path: &str, name: &str) -> Option<String> {
    let result = hive
        .open_subkey_with_flags(approved_path, KEY_SET_VALUE)
        .and_then(|key| key.delete_value(name));
    result
        .err()
        .filter(|e| e.kind() != std::io::ErrorKind::NotFound)
        .map(|e| e.to_string())
}

fn remove_registry(
    hive: &RegKey,
    run: &str,
    approved_path: &str,
    id: &str,
    name: &str,
    expected: &str,
    base: &Path,
) -> Result<Removed, String> {
    let key = hive
        .open_subkey_with_flags(run, KEY_READ | KEY_SET_VALUE)
        .map_err(|e| e.to_string())?;
    let value = key.get_raw_value(name).map_err(|_| "startupNotFound")?;
    let command: String = key.get_value(name).map_err(|_| "startupChanged")?;
    if command != expected {
        return Err("startupChanged".into());
    }
    let approval = match hive
        .open_subkey(approved_path)
        .and_then(|key| key.get_raw_value(name))
    {
        Ok(value) => Some(value),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => None,
        Err(error) => return Err(error.to_string()),
    };
    let directory = backup_dir(base)?;
    let backup = serde_json::json!({ "schema": 1, "id": id, "name": name, "command": command, "registryPath": run,
        "value": raw_backup(&value), "approval": approval.as_ref().map(raw_backup) });
    std::fs::write(
        directory.join("entry.json"),
        serde_json::to_vec_pretty(&backup).map_err(|e| e.to_string())?,
    )
    .map_err(|e| e.to_string())?;
    // Recheck after writing the backup, immediately before deleting this value.
    let current = key.get_raw_value(name).map_err(|_| "startupChanged")?;
    if current.bytes != value.bytes || current.vtype != value.vtype {
        return Err("startupChanged".into());
    }
    key.delete_value(name).map_err(|e| e.to_string())?;
    Ok(Removed {
        backup: directory.display().to_string(),
        warning: remove_approval(hive, approved_path, name),
    })
}

fn remove_file(path: &Path, id: &str, expected: &str, base: &Path) -> Result<Removed, String> {
    if path.display().to_string() != expected {
        return Err("startupChanged".into());
    }
    let mut original = crate::force_delete::read_duplicate(path, None, false)?;
    let directory = backup_dir(base)?;
    let mut copy = std::fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(directory.join("startup-item.backup"))
        .map_err(|e| e.to_string())?;
    let size = std::io::copy(&mut original.file, &mut copy).map_err(|e| e.to_string())?;
    copy.sync_all().map_err(|e| e.to_string())?;
    if size != original.stamp.bytes() {
        return Err("startupChanged".into());
    }
    std::fs::write(directory.join("entry.json"), serde_json::to_vec_pretty(&serde_json::json!({ "schema": 1, "id": id, "source": path, "command": expected, "file": "startup-item.backup" })).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    let stamp = original.stamp.clone();
    drop(original);
    crate::force_delete::delete_backed_up_file(path, &stamp)?;
    Ok(Removed {
        backup: directory.display().to_string(),
        warning: None,
    })
}

/// Remove only the reviewed autostart entry. The installed app is untouched.
pub fn remove(id: &str, expected: &str) -> Result<Removed, String> {
    let entry = parse_id(id)?;
    if entry.machine && !crate::win::is_admin() {
        return Err("needsAdmin".into());
    }
    let base = crate::portable::data_dir().join("startup-backup");
    let approval_path = format!(r"{APPROVED}\{}", entry.sub);
    let hive = hive(entry.machine);
    if entry.sub == "StartupFolder" {
        let path = startup_folder(entry.machine).join(entry.name);
        // Leave the approval flag in place so restoring the shortcut also keeps
        // its former enabled/disabled state. Only the startup file is removed.
        remove_file(&path, id, expected, &base)
    } else {
        remove_registry(
            &hive,
            if entry.sub == "Run32" { RUN32 } else { RUN },
            &approval_path,
            id,
            entry.name,
            expected,
            &base,
        )
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    struct Fixture {
        registry: String,
        files: PathBuf,
    }
    impl Fixture {
        fn new() -> Self {
            let serial = NEXT_BACKUP.fetch_add(1, Ordering::Relaxed);
            let name = format!("{}-{serial}", std::process::id());
            let registry = format!(r"Software\Xpace\Tests\Startup\{name}");
            let files = std::env::temp_dir().join(format!("xpace-startup-test-{name}"));
            std::fs::create_dir(&files).unwrap();
            hive(false).create_subkey(&registry).unwrap();
            Self { registry, files }
        }
        fn run(&self) -> String {
            format!(r"{}\Run", self.registry)
        }
        fn approval(&self) -> String {
            format!(r"{}\Approved", self.registry)
        }
        fn seed(&self) {
            let (run, _) = hive(false).create_subkey(self.run()).unwrap();
            run.set_value("Example", &r"C:\Apps\Example.exe").unwrap();
            run.set_value("Other", &r"C:\Apps\Other.exe").unwrap();
            let (approved, _) = hive(false).create_subkey(self.approval()).unwrap();
            approved
                .set_raw_value(
                    "Example",
                    &RegValue {
                        bytes: flag(false),
                        vtype: REG_BINARY,
                    },
                )
                .unwrap();
            approved
                .set_raw_value(
                    "Other",
                    &RegValue {
                        bytes: flag(true),
                        vtype: REG_BINARY,
                    },
                )
                .unwrap();
        }
    }
    impl Drop for Fixture {
        fn drop(&mut self) {
            // Only the isolated namespace and directory constructed by this fixture.
            let _ = hive(false).delete_subkey_all(&self.registry);
            let _ = std::fs::remove_dir_all(&self.files);
        }
    }

    #[test]
    fn deletion_ids_cannot_choose_arbitrary_registry_keys_or_paths() {
        assert!(parse_id("0|Run|@littlebird/desktop").is_ok());
        assert!(parse_id("1|Run32|App").is_ok());
        assert!(parse_id("0|StartupFolder|App.lnk").is_ok());
        for id in [
            "2|Run|App",
            "x|Run|App",
            "0|Run32|App",
            "0|OtherKey|App",
            "0|Run|",
            "0|StartupFolder|..",
            "0|StartupFolder|..\\file",
            "0|StartupFolder|C:\\file",
            "0|StartupFolder|file:stream",
            "0|StartupFolder|file.",
        ] {
            assert!(parse_id(id).is_err(), "{id}");
        }
    }

    #[test]
    fn removes_only_the_selected_value_and_retains_a_backup() {
        let fixture = Fixture::new();
        fixture.seed();
        let result = remove_registry(
            &hive(false),
            &fixture.run(),
            &fixture.approval(),
            "0|Run|Example",
            "Example",
            r"C:\Apps\Example.exe",
            &fixture.files.join("backup"),
        )
        .unwrap();
        let run = hive(false).open_subkey(fixture.run()).unwrap();
        assert!(run.get_raw_value("Example").is_err());
        assert_eq!(
            run.get_value::<String, _>("Other").unwrap(),
            r"C:\Apps\Other.exe"
        );
        let approval = hive(false).open_subkey(fixture.approval()).unwrap();
        assert!(approval.get_raw_value("Example").is_err());
        assert!(approval.get_raw_value("Other").is_ok());
        let backup: serde_json::Value = serde_json::from_slice(
            &std::fs::read(Path::new(&result.backup).join("entry.json")).unwrap(),
        )
        .unwrap();
        assert_eq!(backup["command"], r"C:\Apps\Example.exe");
        assert_eq!(backup["value"]["type"], "REG_SZ");
        assert_eq!(backup["approval"]["bytes"][0], 3);
        assert!(result.warning.is_none());
    }

    #[test]
    fn changed_entries_and_backup_failures_do_not_remove_anything() {
        let fixture = Fixture::new();
        fixture.seed();
        assert!(remove_registry(
            &hive(false),
            &fixture.run(),
            &fixture.approval(),
            "0|Run|Example",
            "Example",
            "changed",
            &fixture.files.join("backup")
        )
        .is_err());
        let blocked = fixture.files.join("not-a-directory");
        std::fs::write(&blocked, b"fixture").unwrap();
        assert!(remove_registry(
            &hive(false),
            &fixture.run(),
            &fixture.approval(),
            "0|Run|Example",
            "Example",
            r"C:\Apps\Example.exe",
            &blocked
        )
        .is_err());
        assert!(hive(false)
            .open_subkey(fixture.run())
            .unwrap()
            .get_raw_value("Example")
            .is_ok());
    }

    #[test]
    fn startup_shortcut_is_backed_up_and_its_program_is_kept() {
        let fixture = Fixture::new();
        let program = fixture.files.join("program.exe");
        let shortcut = fixture.files.join("entry.lnk");
        std::fs::write(&program, b"program fixture").unwrap();
        std::fs::write(&shortcut, program.display().to_string()).unwrap();
        let original = std::fs::read(&shortcut).unwrap();
        let result = remove_file(
            &shortcut,
            "0|StartupFolder|entry.lnk",
            &shortcut.display().to_string(),
            &fixture.files.join("backup"),
        )
        .unwrap();
        assert!(!shortcut.exists());
        assert_eq!(std::fs::read(&program).unwrap(), b"program fixture");
        assert_eq!(
            std::fs::read(Path::new(&result.backup).join("startup-item.backup")).unwrap(),
            original
        );
    }

    #[test]
    fn linked_startup_files_are_preserved() {
        let fixture = Fixture::new();
        let file = fixture.files.join("entry.lnk");
        let linked = fixture.files.join("linked");
        std::fs::write(&file, b"fixture").unwrap();
        std::fs::hard_link(&file, &linked).unwrap();
        assert!(remove_file(
            &file,
            "0|StartupFolder|entry.lnk",
            &file.display().to_string(),
            &fixture.files.join("backup")
        )
        .is_err());
        assert!(file.exists() && linked.exists());
    }

    #[test]
    fn flag_layout_matches_task_manager() {
        let on = flag(true);
        assert_eq!(on, vec![2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
        let off = flag(false);
        assert_eq!(off.len(), 12);
        assert_eq!(off[0] & 1, 1, "odd first byte = disabled");
        assert!(
            u64::from_le_bytes(off[4..].try_into().unwrap()) > 130_000_000_000_000_000,
            "FILETIME after 2012"
        );
    }
}
