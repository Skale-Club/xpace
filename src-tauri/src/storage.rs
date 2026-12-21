//! Installed application data, independent of the executable's location.
//! Match Tauri's app-local-data path so its NSIS uninstaller recognizes it.

use std::fs;
use std::io::{self, Write};
use std::os::windows::fs::MetadataExt;
use std::path::{Path, PathBuf};

pub fn exe_dir() -> PathBuf {
    std::env::current_exe()
        .expect("Windows executable path is unavailable")
        .parent()
        .expect("Windows executable has no parent directory")
        .to_path_buf()
}

pub fn data_dir() -> PathBuf {
    let dir = dirs::data_local_dir()
        .expect("Windows LocalAppData is unavailable")
        .join("club.skale.xpace");
    let _ = fs::create_dir_all(&dir);
    dir
}

const LEGACY_NAMES: &[&str] = &[
    "xpace.json", "reports", "exports", "driver-backup", "startup-backup", "update-source.json",
];

/// Import old portable data once, keeping the originals and all newer settings.
pub fn initialize() -> io::Result<()> {
    let exe = exe_dir();
    migrate_legacy(&exe, &data_dir())?;
    sync_install_version();
    Ok(())
}

fn migrate_legacy(exe: &Path, destination: &Path) -> io::Result<()> {
    let marker = destination.join(".portable-migration-v1");
    if marker.exists() { return Ok(()); }
    fs::create_dir_all(destination)?;
    for source in [exe.join("Data"), exe.to_path_buf()] {
        // A linked Data folder must never turn migration into an arbitrary tree copy.
        if source.exists() && fs::symlink_metadata(&source)?.file_attributes() & 0x400 != 0 {
            return Err(io::Error::new(io::ErrorKind::InvalidInput, "Linked legacy data is not imported"));
        }
        for name in LEGACY_NAMES {
            let old = source.join(name);
            if old.exists() { copy_missing(&old, &destination.join(name))?; }
        }
    }
    fs::write(marker, b"Legacy data imported without removing the originals.\n")
}

fn copy_missing(source: &Path, target: &Path) -> io::Result<()> {
    let metadata = fs::symlink_metadata(source)?;
    if metadata.file_attributes() & 0x400 != 0 {
        return Err(io::Error::new(io::ErrorKind::InvalidInput, "Linked legacy items are not imported"));
    }
    if target.exists() && fs::symlink_metadata(target)?.file_attributes() & 0x400 != 0 {
        return Err(io::Error::new(io::ErrorKind::InvalidInput, "Linked migration destinations are refused"));
    }
    if metadata.is_dir() {
        fs::create_dir_all(target)?;
        for entry in fs::read_dir(source)? {
            let entry = entry?;
            copy_missing(&entry.path(), &target.join(entry.file_name()))?;
        }
    } else if metadata.is_file() && !target.exists() {
        // Publish a complete file atomically, without replacing another instance's data.
        let name = target.file_name().unwrap().to_string_lossy();
        let temporary = target.with_file_name(format!(".{name}.migration-{}", std::process::id()));
        let result = (|| {
            let mut output = fs::OpenOptions::new().write(true).create_new(true).open(&temporary)?;
            io::copy(&mut fs::File::open(source)?, &mut output)?;
            output.flush()?;
            output.sync_all()?;
            drop(output);
            match fs::hard_link(&temporary, target) {
                Ok(()) => Ok(()),
                Err(error) if error.kind() == io::ErrorKind::AlreadyExists => Ok(()),
                Err(error) => Err(error),
            }
        })();
        let _ = fs::remove_file(temporary);
        result?;
    }
    Ok(())
}

/// Keep Windows' installed-app version correct after a signed in-place update.
/// Only modify the existing current-user installer record for this exact location.
pub fn sync_install_version() {
    use winreg::{enums::{HKEY_CURRENT_USER, KEY_READ, KEY_SET_VALUE}, RegKey};
    let Ok(key) = RegKey::predef(HKEY_CURRENT_USER).open_subkey_with_flags(
        r"Software\Microsoft\Windows\CurrentVersion\Uninstall\Xpace", KEY_READ | KEY_SET_VALUE,
    ) else { return };
    let Ok(location) = key.get_value::<String, _>("InstallLocation") else { return };
    let Ok(publisher) = key.get_value::<String, _>("Publisher") else { return };
    if publisher == "Skale Club" && same_install_location(&location, &exe_dir()) {
        let _ = key.set_value("DisplayVersion", &env!("CARGO_PKG_VERSION"));
    }
}

fn same_install_location(location: &str, exe_directory: &Path) -> bool {
    let installed = Path::new(location.trim_matches('"')).canonicalize();
    let running = exe_directory.canonicalize();
    matches!((installed, running), (Ok(a), Ok(b)) if a.to_string_lossy().eq_ignore_ascii_case(&b.to_string_lossy()))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicUsize, Ordering};
    static NEXT: AtomicUsize = AtomicUsize::new(0);
    struct Fixture(PathBuf);
    impl Fixture {
        fn new() -> Self {
            let path = std::env::temp_dir().join(format!("xpace-storage-{}-{}", std::process::id(), NEXT.fetch_add(1, Ordering::Relaxed)));
            fs::create_dir_all(path.join("exe/Data/reports")).unwrap();
            Self(path)
        }
    }
    impl Drop for Fixture { fn drop(&mut self) { let _ = fs::remove_dir_all(&self.0); } }

    #[test]
    fn imports_legacy_data_preserving_originals_and_newer_settings() {
        let f = Fixture::new();
        let exe = f.0.join("exe"); let target = f.0.join("installed-data");
        fs::write(exe.join("Data/xpace.json"), b"old settings").unwrap();
        fs::write(exe.join("Data/reports/keep.html"), b"report").unwrap();
        fs::write(exe.join("unrelated.txt"), b"do not import").unwrap();
        fs::create_dir_all(&target).unwrap();
        fs::write(target.join("xpace.json"), b"new settings").unwrap();
        migrate_legacy(&exe, &target).unwrap();
        assert_eq!(fs::read(target.join("xpace.json")).unwrap(), b"new settings");
        assert_eq!(fs::read(target.join("reports/keep.html")).unwrap(), b"report");
        assert!(exe.join("Data/reports/keep.html").exists());
        assert!(!target.join("unrelated.txt").exists());
        fs::write(exe.join("Data/reports/later.html"), b"old copy changed").unwrap();
        migrate_legacy(&exe, &target).unwrap();
        assert!(!target.join("reports/later.html").exists());
    }

    #[test]
    fn refuses_linked_legacy_trees_without_marking_migration_complete() {
        let f = Fixture::new();
        let outside = f.0.join("outside"); fs::create_dir(&outside).unwrap();
        // Junctions require no symbolic-link privilege on Windows.
        let link = f.0.join("exe").join("Data").join("exports");
        let result = std::process::Command::new("cmd").args(["/c", "mklink", "/J"]).arg(&link).arg(&outside).output().unwrap();
        assert!(result.status.success(), "{}", String::from_utf8_lossy(&result.stderr));
        let target = f.0.join("target");
        assert!(migrate_legacy(&f.0.join("exe"), &target).is_err());
        assert!(!target.join(".portable-migration-v1").exists());
        fs::remove_dir(link).unwrap();
    }

    #[test]
    fn install_record_must_match_the_running_location() {
        let f = Fixture::new();
        let exe = f.0.join("exe");
        assert!(same_install_location(&format!("\"{}\"", exe.display()), &exe));
        assert!(!same_install_location(&f.0.display().to_string(), &exe));
        assert!(!same_install_location("C:\\missing-xpace-installation", &exe));
    }

    #[test]
    fn data_is_user_scoped_and_not_beside_the_executable() {
        assert_eq!(data_dir(), dirs::data_local_dir().unwrap().join("club.skale.xpace"));
        assert_ne!(data_dir(), exe_dir().join("Data"));
    }
}
