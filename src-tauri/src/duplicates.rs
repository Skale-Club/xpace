//! Content-based duplicate search. Scanning is read-only; only selected copies
//! from the current native snapshot can be recycled, with a verified survivor.
use crate::{find, force_delete, space_win};
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::{
    collections::{BTreeMap, HashSet},
    fs,
    io::{Read, Seek, SeekFrom},
    os::windows::fs::MetadataExt,
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicBool, AtomicU64, Ordering},
        Arc, Mutex,
    },
    time::Instant,
};
use tauri::{AppHandle, Emitter, Manager, State};

const MAX_FILES: usize = 250_000;
const MAX_SELECTION: usize = 5_000;
const BUFFER: usize = 128 * 1024;
static NEXT_SCAN: AtomicU64 = AtomicU64::new(1);

#[derive(Default)]
pub struct Duplicates {
    service: Arc<Service>,
}

#[derive(Default)]
struct Service {
    busy: AtomicBool,
    cancel: AtomicBool,
    snapshot: Mutex<Option<Snapshot>>,
}

struct Operation(Arc<Service>);
impl Drop for Operation {
    fn drop(&mut self) {
        self.0.busy.store(false, Ordering::SeqCst);
    }
}
impl Service {
    fn begin(self: &Arc<Self>) -> Result<Operation, String> {
        self.busy
            .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
            .map_err(|_| "busy")?;
        self.cancel.store(false, Ordering::Relaxed);
        Ok(Operation(self.clone()))
    }
    fn check(&self) -> Result<(), String> {
        if self.cancel.load(Ordering::Relaxed) {
            Err("cancelled".into())
        } else {
            Ok(())
        }
    }
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CopyFile {
    id: usize,
    path: String,
    modified_ms: u64,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Group {
    id: usize,
    size: u64,
    files: Vec<CopyFile>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Report {
    scan_id: String,
    path: String,
    files: usize,
    skipped: usize,
    limited: bool,
    elapsed_ms: u64,
    groups: Vec<Group>,
}

struct Record {
    copy: CopyFile,
    stamp: force_delete::DuplicateStamp,
}
struct NativeGroup {
    id: usize,
    size: u64,
    digest: [u8; 32],
    files: Vec<Record>,
}
struct Snapshot {
    report: Report,
    groups: Vec<NativeGroup>,
}
impl Snapshot {
    fn report(&self) -> Report {
        let mut report = self.report.clone();
        report.groups = self
            .groups
            .iter()
            .filter(|g| g.files.len() > 1)
            .map(|g| Group {
                id: g.id,
                size: g.size,
                files: g.files.iter().map(|f| f.copy.clone()).collect(),
            })
            .collect();
        report
    }
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct Progress {
    phase: &'static str,
    files: usize,
    checked: usize,
    total: usize,
    current: String,
}

struct Ticker<'a> {
    app: Option<&'a AppHandle>,
    last: Instant,
    progress: Progress,
}
impl Ticker<'_> {
    fn emit(&mut self, path: &Path, force: bool) {
        if force || self.last.elapsed().as_millis() >= 150 {
            self.progress.current = path.display().to_string();
            if let Some(app) = self.app {
                let _ = app.emit("duplicates-progress", self.progress.clone());
            }
            self.last = Instant::now();
        }
    }
}

fn hash(file: &mut fs::File, service: &Service, prefix: bool) -> Result<[u8; 32], String> {
    file.seek(SeekFrom::Start(0)).map_err(|e| e.to_string())?;
    let mut digest = Sha256::new();
    let mut buffer = vec![0u8; BUFFER];
    if prefix {
        service.check()?;
        let n = file
            .metadata()
            .map_err(|e| e.to_string())?
            .len()
            .min(BUFFER as u64) as usize;
        file.read_exact(&mut buffer[..n])
            .map_err(|e| e.to_string())?;
        digest.update(&buffer[..n]);
        return Ok(digest.finalize().into());
    }
    loop {
        service.check()?;
        let n = file.read(&mut buffer).map_err(|e| e.to_string())?;
        if n == 0 {
            break;
        }
        digest.update(&buffer[..n]);
    }
    Ok(digest.finalize().into())
}

fn equal(a: &mut fs::File, b: &mut fs::File) -> Result<bool, String> {
    a.seek(SeekFrom::Start(0)).map_err(|e| e.to_string())?;
    b.seek(SeekFrom::Start(0)).map_err(|e| e.to_string())?;
    let (mut left, mut right) = (vec![0; BUFFER], vec![0; BUFFER]);
    // read_exact avoids treating a short read as a content difference.
    let mut remaining = a.metadata().map_err(|e| e.to_string())?.len();
    if b.metadata().map_err(|e| e.to_string())?.len() != remaining {
        return Ok(false);
    }
    while remaining > 0 {
        let n = remaining.min(BUFFER as u64) as usize;
        a.read_exact(&mut left[..n]).map_err(|e| e.to_string())?;
        b.read_exact(&mut right[..n]).map_err(|e| e.to_string())?;
        if left[..n] != right[..n] {
            return Ok(false);
        }
        remaining -= n as u64;
    }
    Ok(true)
}

fn scan(root: &Path, service: &Service, app: Option<&AppHandle>) -> Result<Snapshot, String> {
    let started = Instant::now();
    // Pin the root for the entire search, including its ancestors.
    let _root = force_delete::duplicate_directory(root)?;
    let mut sizes: BTreeMap<u64, Vec<PathBuf>> = BTreeMap::new();
    let mut folders = vec![(root.to_path_buf(), 0usize)];
    let (mut files, mut skipped, mut visited, mut limited) = (0, 0, 0, false);
    let mut ticker = Ticker {
        app,
        last: Instant::now(),
        progress: Progress {
            phase: "listing",
            files: 0,
            checked: 0,
            total: 0,
            current: String::new(),
        },
    };
    ticker.emit(root, true);
    'walk: while let Some((folder, depth)) = folders.pop() {
        service.check()?;
        if depth > 128 {
            skipped += 1;
            continue;
        }
        let _pin = match force_delete::duplicate_directory(&folder) {
            Ok(pin) => pin,
            Err(_) => {
                skipped += 1;
                continue;
            }
        };
        let entries = match fs::read_dir(&folder) {
            Ok(entries) => entries,
            Err(_) => {
                skipped += 1;
                continue;
            }
        };
        for entry in entries {
            service.check()?;
            visited += 1;
            if visited > MAX_FILES {
                limited = true;
                break 'walk;
            }
            let entry = match entry {
                Ok(entry) => entry,
                Err(_) => {
                    skipped += 1;
                    continue;
                }
            };
            let path = entry.path();
            let metadata = match fs::symlink_metadata(&path) {
                Ok(m) => m,
                Err(_) => {
                    skipped += 1;
                    continue;
                }
            };
            // Never follow reparse points or hydrate offline cloud placeholders.
            if metadata.file_attributes() & (0x400 | 0x1000 | 0x40000 | 0x400000) != 0 {
                skipped += 1;
                continue;
            }
            if metadata.is_dir() {
                // Windows/program trees are protected by read_duplicate too;
                // avoid spending the search on them. Profile containers can be scanned.
                let profile_tree = ["USERPROFILE", "PUBLIC"]
                    .iter()
                    .filter_map(std::env::var_os)
                    .any(|p| {
                        force_delete::under(&path, Path::new(&p))
                            || force_delete::under(Path::new(&p), &path)
                    });
                if force_delete::protected(&path) && !profile_tree {
                    skipped += 1;
                    continue;
                }
                folders.push((path.clone(), depth + 1));
            } else if metadata.is_file() {
                files += 1;
                if metadata.len() > 0 {
                    sizes.entry(metadata.len()).or_default().push(path.clone());
                }
            }
            ticker.progress.files = files;
            ticker.emit(&path, false);
        }
    }
    let total = sizes.values().filter(|v| v.len() > 1).map(Vec::len).sum();
    ticker.progress.phase = "hashing";
    ticker.progress.total = total;
    ticker.emit(root, true);
    let mut groups = Vec::new();
    let mut next_id = 0;
    for (size, mut paths) in sizes.into_iter().filter(|(_, v)| v.len() > 1) {
        paths.sort();
        let mut prefixes: BTreeMap<[u8; 32], Vec<(PathBuf, force_delete::DuplicateStamp)>> =
            BTreeMap::new();
        for path in paths {
            service.check()?;
            let read = force_delete::read_duplicate(&path, None, false).and_then(|mut f| {
                if f.stamp.bytes() != size {
                    return Err("selectionChanged".into());
                }
                let digest = hash(&mut f.file, service, true)?;
                Ok((digest, f.stamp))
            });
            match read {
                Ok((digest, stamp)) => prefixes
                    .entry(digest)
                    .or_default()
                    .push((path.clone(), stamp)),
                Err(error) if error == "cancelled" => return Err(error),
                Err(_) => skipped += 1,
            }
            ticker.progress.checked += 1;
            ticker.emit(&path, false);
        }
        for candidates in prefixes.into_values().filter(|v| v.len() > 1) {
            let mut hashes: BTreeMap<[u8; 32], Vec<Record>> = BTreeMap::new();
            for (path, stamp) in candidates {
                service.check()?;
                let read =
                    force_delete::read_duplicate(&path, Some(&stamp), false).and_then(|mut f| {
                        let digest = hash(&mut f.file, service, false)?;
                        Ok((digest, f.stamp))
                    });
                match read {
                    Ok((digest, stamp)) => {
                        let modified_ms = fs::metadata(&path)
                            .ok()
                            .and_then(|m| m.modified().ok())
                            .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
                            .map(|d| d.as_millis() as u64)
                            .unwrap_or(0);
                        hashes.entry(digest).or_default().push(Record {
                            copy: CopyFile {
                                id: next_id,
                                path: path.display().to_string(),
                                modified_ms,
                            },
                            stamp,
                        });
                        next_id += 1;
                    }
                    Err(error) if error == "cancelled" => return Err(error),
                    Err(_) => skipped += 1,
                }
                ticker.emit(&path, false);
            }
            for (digest, records) in hashes.into_iter().filter(|(_, v)| v.len() > 1) {
                groups.push(NativeGroup {
                    id: groups.len(),
                    size,
                    digest,
                    files: records,
                });
            }
        }
    }
    service.check()?;
    groups.sort_by_key(|g| std::cmp::Reverse(g.size.saturating_mul((g.files.len() - 1) as u64)));
    Ok(Snapshot {
        report: Report {
            scan_id: NEXT_SCAN.fetch_add(1, Ordering::Relaxed).to_string(),
            path: root.display().to_string(),
            files,
            skipped,
            limited,
            elapsed_ms: started.elapsed().as_millis() as u64,
            groups: Vec::new(),
        },
        groups,
    })
}

#[derive(Serialize)]
pub struct Failure {
    path: String,
    error: String,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Recycled {
    removed: Vec<usize>,
    bytes: u64,
    errors: Vec<Failure>,
    report: Report,
}

fn recycle_with(
    snapshot: &mut Snapshot,
    scan_id: &str,
    ids: &[usize],
    mut recycle: impl FnMut(&Path) -> Result<(), String>,
) -> Result<Recycled, String> {
    if scan_id != snapshot.report.scan_id {
        return Err("expiredSelection".into());
    }
    let selected: HashSet<usize> = ids.iter().copied().collect();
    if selected.is_empty() || selected.len() != ids.len() || selected.len() > MAX_SELECTION {
        return Err("invalidSelection".into());
    }
    let known: HashSet<usize> = snapshot
        .groups
        .iter()
        .flat_map(|g| g.files.iter().map(|f| f.copy.id))
        .collect();
    if !selected.is_subset(&known) {
        return Err("invalidSelection".into());
    }
    // Validate every group before any file-system mutation.
    if snapshot
        .groups
        .iter()
        .any(|g| g.files.iter().all(|f| selected.contains(&f.copy.id)))
    {
        return Err("keepOne".into());
    }
    let mut removed = Vec::new();
    let mut bytes = 0;
    let mut errors = Vec::new();
    let service = Service::default();
    for group in &mut snapshot.groups {
        if !group.files.iter().any(|f| selected.contains(&f.copy.id)) {
            continue;
        }
        // A keeper stays open without write/delete sharing throughout the group.
        let mut keeper = group
            .files
            .iter()
            .filter(|f| !selected.contains(&f.copy.id))
            .find_map(|f| {
                let mut read =
                    force_delete::read_duplicate(Path::new(&f.copy.path), Some(&f.stamp), false)
                        .ok()?;
                (hash(&mut read.file, &service, false).ok()? == group.digest).then_some(read)
            });
        for record in group.files.iter().filter(|f| selected.contains(&f.copy.id)) {
            let path = Path::new(&record.copy.path);
            let result = (|| {
                let keeper = keeper.as_mut().ok_or("keeperChanged")?;
                let mut target = force_delete::read_duplicate(path, Some(&record.stamp), true)?;
                if hash(&mut target.file, &service, false)? != group.digest
                    || !equal(&mut keeper.file, &mut target.file)?
                {
                    return Err("selectionChanged".into());
                }
                recycle(path)?;
                // Shell cancellation can report success. Only count files actually gone.
                match fs::symlink_metadata(path) {
                    Err(e) if e.kind() == std::io::ErrorKind::NotFound => {}
                    Err(e) => return Err(e.to_string()),
                    Ok(_) => return Err("aborted".into()),
                }
                Ok(())
            })();
            match result {
                Ok(()) => {
                    removed.push(record.copy.id);
                    bytes += group.size;
                }
                Err(error) => errors.push(Failure {
                    path: record.copy.path.clone(),
                    error,
                }),
            }
        }
        group.files.retain(|f| !removed.contains(&f.copy.id));
    }
    Ok(Recycled {
        removed,
        bytes,
        errors,
        report: snapshot.report(),
    })
}

#[tauri::command]
pub async fn scan_duplicates(app: AppHandle, path: String) -> Result<Report, String> {
    let root = scan_root(&path)?;
    let service = app.state::<Duplicates>().service.clone();
    let operation = service.begin()?;
    tauri::async_runtime::spawn_blocking(move || {
        let _operation = operation;
        *service.snapshot.lock().unwrap() = None;
        let snapshot = scan(&root, &service, Some(&app))?;
        let report = snapshot.report();
        *service.snapshot.lock().unwrap() = Some(snapshot);
        Ok(report)
    })
    .await
    .map_err(|e| e.to_string())?
}

fn scan_root(raw: &str) -> Result<PathBuf, String> {
    let path = find::folder(raw).display().to_string();
    let bytes = path.as_bytes();
    // Drive roots are valid read-only scopes. Individual deletion targets still
    // come solely from the checked snapshot and can never be the scope itself.
    if bytes.len() == 3 && bytes[0].is_ascii_alphabetic() && &bytes[1..] == b":\\" {
        Ok(PathBuf::from(path))
    } else {
        force_delete::parse_path(&path)
    }
}

#[tauri::command]
pub fn cancel_duplicates(state: State<Duplicates>) {
    state.service.cancel.store(true, Ordering::Relaxed);
}

#[tauri::command]
pub async fn recycle_duplicates(
    app: AppHandle,
    window: tauri::WebviewWindow,
    scan_id: String,
    ids: Vec<usize>,
) -> Result<Recycled, String> {
    let owner = window.hwnd().map_err(|e| e.to_string())?.0 as isize;
    let service = app.state::<Duplicates>().service.clone();
    let operation = service.begin()?;
    tauri::async_runtime::spawn_blocking(move || {
        let _operation = operation;
        let mut snapshot = service.snapshot.lock().unwrap();
        let snapshot = snapshot.as_mut().ok_or("noScan")?;
        recycle_with(snapshot, &scan_id, &ids, |path| {
            space_win::recycle(owner, &[path.to_path_buf()])
        })
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;
    struct Fixture(PathBuf);
    impl Fixture {
        fn new() -> Self {
            let root = std::env::temp_dir().join(format!(
                "xpace-duplicates-test-{}-{}",
                std::process::id(),
                NEXT_SCAN.fetch_add(1, Ordering::Relaxed)
            ));
            fs::create_dir(&root).unwrap();
            fs::write(root.join("original.txt"), "identical content").unwrap();
            fs::create_dir(root.join("nested")).unwrap();
            fs::write(root.join("nested/copy.bin"), "identical content").unwrap();
            Self(root)
        }
        fn scan(&self) -> Snapshot {
            scan(&self.0, &Service::default(), None).unwrap()
        }
    }
    impl Drop for Fixture {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }
    #[test]
    fn finds_content_across_names_and_ignores_empty_and_same_size_different_content() {
        let fixture = Fixture::new();
        fs::write(fixture.0.join("different.txt"), "different content").unwrap();
        fs::write(fixture.0.join("empty1"), "").unwrap();
        fs::write(fixture.0.join("empty2"), "").unwrap();
        let snapshot = fixture.scan();
        assert_eq!(snapshot.report.files, 5);
        assert_eq!(snapshot.groups.len(), 1);
        assert_eq!(snapshot.groups[0].files.len(), 2);
    }
    #[test]
    fn checks_the_full_content_beyond_the_prefix() {
        let fixture = Fixture::new();
        let a = vec![42u8; BUFFER + 1];
        let mut b = a.clone();
        b[BUFFER] = 43;
        fs::write(fixture.0.join("large-a"), &a).unwrap();
        fs::write(fixture.0.join("large-b"), &b).unwrap();
        assert_eq!(fixture.scan().groups.len(), 1);
    }
    #[test]
    fn refuses_all_copies_unknown_ids_and_old_scans_before_recycling() {
        let fixture = Fixture::new();
        let mut snapshot = fixture.scan();
        let token = snapshot.report.scan_id.clone();
        let ids: Vec<_> = snapshot.groups[0].files.iter().map(|f| f.copy.id).collect();
        assert_eq!(
            recycle_with(&mut snapshot, &token, &ids, |_| panic!("must not delete"))
                .err()
                .unwrap(),
            "keepOne"
        );
        assert!(
            recycle_with(&mut snapshot, &token, &[usize::MAX], |_| panic!(
                "must not delete"
            ))
            .is_err()
        );
        assert!(recycle_with(&mut snapshot, "old", &[ids[0]], |_| panic!(
            "must not delete"
        ))
        .is_err());
    }
    #[test]
    fn changed_target_and_changed_keeper_are_kept() {
        for change_keeper in [false, true] {
            let fixture = Fixture::new();
            let mut snapshot = fixture.scan();
            let token = snapshot.report.scan_id.clone();
            let target = snapshot.groups[0].files[0].copy.id;
            let changed = &snapshot.groups[0].files[usize::from(change_keeper)]
                .copy
                .path;
            fs::write(changed, "modified").unwrap();
            let result = recycle_with(&mut snapshot, &token, &[target], |_| {
                panic!("must not delete")
            })
            .unwrap();
            assert!(result.removed.is_empty());
            assert_eq!(result.errors.len(), 1);
        }
    }
    #[test]
    fn recycles_only_verified_copies_and_updates_snapshot() {
        let fixture = Fixture::new();
        let mut snapshot = fixture.scan();
        let token = snapshot.report.scan_id.clone();
        let target = snapshot.groups[0].files[0].copy.clone();
        let keeper = snapshot.groups[0].files[1].copy.path.clone();
        // Use a rename inside the disposable fixture; never touch the real Bin.
        let result = recycle_with(&mut snapshot, &token, &[target.id], |path| {
            fs::rename(path, fixture.0.join("recycled")).map_err(|e| e.to_string())
        })
        .unwrap();
        assert_eq!(result.removed, vec![target.id]);
        assert_eq!(result.bytes, 17);
        assert!(result.report.groups.is_empty());
        assert!(Path::new(&keeper).exists());
    }
    #[test]
    fn skips_hardlinks_and_supports_cancellation() {
        let fixture = Fixture::new();
        fs::hard_link(fixture.0.join("original.txt"), fixture.0.join("hardlink")).unwrap();
        assert!(fixture.scan().groups.is_empty());
        let service = Service::default();
        service.cancel.store(true, Ordering::Relaxed);
        assert_eq!(scan(&fixture.0, &service, None).err().unwrap(), "cancelled");
    }
    #[test]
    fn partial_failures_and_cancelled_shell_operations_are_reported() {
        let fixture = Fixture::new();
        let mut snapshot = fixture.scan();
        let token = snapshot.report.scan_id.clone();
        let id = snapshot.groups[0].files[0].copy.id;
        let result = recycle_with(&mut snapshot, &token, &[id], |_| Ok(())).unwrap();
        assert!(result.removed.is_empty());
        assert_eq!(result.errors[0].error, "aborted");
        assert_eq!(result.report.groups.len(), 1);
    }

    #[test]
    fn keeps_a_survivor_when_another_copy_is_missing() {
        let fixture = Fixture::new();
        fs::write(fixture.0.join("third"), "identical content").unwrap();
        let mut snapshot = fixture.scan();
        let token = snapshot.report.scan_id.clone();
        let selected = snapshot.groups[0].files[0].copy.id;
        fs::remove_file(&snapshot.groups[0].files[1].copy.path).unwrap();
        let keeper = snapshot.groups[0].files[2].copy.path.clone();
        let result = recycle_with(&mut snapshot, &token, &[selected], |p| {
            fs::rename(p, fixture.0.join("recycled")).map_err(|e| e.to_string())
        })
        .unwrap();
        assert_eq!(result.removed, vec![selected]);
        assert!(Path::new(&keeper).is_file());
    }

    #[test]
    fn write_and_delete_of_survivor_are_blocked_during_recycling() {
        let fixture = Fixture::new();
        let mut snapshot = fixture.scan();
        let token = snapshot.report.scan_id.clone();
        let selected = snapshot.groups[0].files[0].copy.id;
        let keeper = snapshot.groups[0].files[1].copy.path.clone();
        let result = recycle_with(&mut snapshot, &token, &[selected], |p| {
            assert!(fs::write(&keeper, "changed").is_err());
            assert!(fs::remove_file(&keeper).is_err());
            fs::rename(p, fixture.0.join("recycled")).map_err(|e| e.to_string())
        })
        .unwrap();
        assert_eq!(result.removed, vec![selected]);
        assert_eq!(fs::read_to_string(keeper).unwrap(), "identical content");
    }

    #[test]
    fn rejects_replaced_files_even_with_identical_contents() {
        let fixture = Fixture::new();
        let mut snapshot = fixture.scan();
        let token = snapshot.report.scan_id.clone();
        let file = snapshot.groups[0].files[0].copy.clone();
        fs::rename(&file.path, fixture.0.join("old-file")).unwrap();
        fs::write(&file.path, "identical content").unwrap();
        let result = recycle_with(&mut snapshot, &token, &[file.id], |_| {
            panic!("must not recycle replacement")
        })
        .unwrap();
        assert!(result.removed.is_empty());
        assert_eq!(result.errors[0].error, "selectionChanged");
    }

    #[test]
    fn busy_guard_releases_after_operation() {
        let service = Arc::new(Service::default());
        let operation = service.begin().unwrap();
        assert!(service.begin().is_err());
        drop(operation);
        assert!(service.begin().is_ok());
    }

    #[test]
    fn accepts_local_scopes_and_rejects_network_and_ambiguous_paths() {
        assert_eq!(scan_root(r"C:\").unwrap(), PathBuf::from(r"C:\"));
        assert_eq!(
            scan_root(r"C:\Users\Example").unwrap(),
            PathBuf::from(r"C:\Users\Example")
        );
        for path in [
            r"\\server\share",
            r"\\?\C:\Users",
            r"C:\temp\..\Windows",
            r"relative",
            r"C:\file:stream",
        ] {
            assert!(scan_root(path).is_err(), "{path}");
        }
    }

    #[test]
    #[ignore = "moves one disposable test copy into the real Windows Recycle Bin"]
    fn recycles_fixture_through_windows() {
        let fixture = Fixture::new();
        let mut snapshot = fixture.scan();
        let token = snapshot.report.scan_id.clone();
        let file = snapshot.groups[0].files[0].copy.clone();
        let keeper = snapshot.groups[0].files[1].copy.path.clone();
        let result = recycle_with(&mut snapshot, &token, &[file.id], |p| {
            space_win::recycle(0, &[p.to_path_buf()])
        })
        .unwrap();
        assert!(
            result.errors.is_empty(),
            "{:?}",
            result.errors.iter().map(|e| &e.error).collect::<Vec<_>>()
        );
        assert_eq!(result.removed, vec![file.id]);
        assert!(Path::new(&keeper).is_file());
    }
}
