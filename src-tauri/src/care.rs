//! The PC care pages (from Xcare): health overview, junk cleaning, startup
//! programs, installed apps, power plans, Windows' own tools and Force Delete.
//! It only does what actually helps, and leaves out registry cleaners and
//! "RAM boosters".

use crate::{apps, cleaner, force_delete, icons, power, startup, win};
use serde::Serialize;
use std::collections::HashMap;
use std::sync::{Mutex, atomic::{AtomicBool, Ordering}};
use tauri::{AppHandle, Emitter, Manager};
use wmi::{COMLibrary, Variant, WMIConnection};

#[derive(Default)]
pub struct Care {
    force_delete: force_delete::Service,
    /// Files found by the last scan, per category; cleaning deletes only these.
    scanned: Mutex<HashMap<String, cleaner::Files>>,
    /// Last provider evidence, including pending and incomplete coverage.
    disk_health: Mutex<DiskHealth>,
    checking_disks: AtomicBool,
}

#[derive(Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct Status {
    admin: bool,
    drive: String,
    free: u64,
    total: u64,
    uptime: u64,
    memory_load: Option<u32>,
    recycle_bin: u64,
    unhealthy_disks: Vec<String>,
    disk_health: DiskHealth,
}

pub fn read_status(disk_health: DiskHealth) -> Status {
    let drive = std::env::var("SystemDrive").unwrap_or_else(|_| "C:".into());
    let (free, total) = win::disk_space(&format!("{drive}\\")).unwrap_or((0, 0));
    Status {
        admin: win::is_admin(),
        drive,
        free,
        total,
        uptime: win::uptime_seconds(),
        memory_load: win::memory_load(),
        recycle_bin: win::recycle_bin().0,
        unhealthy_disks: disk_health.problems.clone(),
        disk_health,
    }
}

#[tauri::command]
pub async fn get_status(app: AppHandle, refresh_health: Option<bool>) -> Result<Status, String> {
    if refresh_health == Some(true) { check_disks(app.clone()); }
    tauri::async_runtime::spawn_blocking(move || {
        let health = app.state::<Care>().disk_health.lock().unwrap().clone();
        read_status(health)
    }).await.map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn scan_junk(app: AppHandle) -> Result<Vec<cleaner::Found>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let (found, lists) = cleaner::scan(win::is_admin(), &mut |p| {
            let _ = app.emit("scan-progress", p);
        });
        *app.state::<Care>().scanned.lock().unwrap() = lists;
        found
    })
    .await
    .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn clean_junk(app: AppHandle, ids: Vec<String>) -> cleaner::Cleaned {
    tauri::async_runtime::spawn_blocking(move || {
        let care = app.state::<Care>();
        let mut scanned = care.scanned.lock().unwrap();
        let result = cleaner::clean(&ids, &scanned, win::is_admin(), &mut |p| {
            let _ = app.emit("clean-progress", p);
        });
        // The lists are spent; a new scan is needed before cleaning again.
        scanned.clear();
        result
    })
    .await
    .unwrap_or_default()
}

#[tauri::command]
pub fn list_startup() -> Vec<startup::Item> {
    startup::list()
}

#[tauri::command]
pub fn set_startup(id: String, enabled: bool) -> Result<(), String> {
    startup::set(&id, enabled)
}

#[tauri::command]
pub async fn remove_startup(id: String, command: String) -> Result<startup::Removed, String> {
    tauri::async_runtime::spawn_blocking(move || startup::remove(&id, &command)).await.map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn list_apps() -> Vec<apps::App> {
    tauri::async_runtime::spawn_blocking(apps::list).await.unwrap_or_default()
}

/// Real icons for a list ("startup", "apps" or "cleaner"), by item id. Sent
/// after the list itself, so the list shows without waiting for them.
#[tauri::command]
pub async fn list_icons(kind: String) -> HashMap<String, String> {
    tauri::async_runtime::spawn_blocking(move || match kind.as_str() {
        "startup" => startup::list().into_iter().filter_map(|i| Some((i.id, icons::command(&i.command)?))).collect(),
        "apps" => apps::list()
            .into_iter()
            .filter_map(|a| {
                let (path, index) = icons::location(&a.icon);
                Some((a.id, icons::file(&path, index)?))
            })
            .collect(),
        "cleaner" => icons::categories().into_iter().map(|(id, url)| (id.to_string(), url)).collect(),
        _ => HashMap::new(),
    })
    .await
    .unwrap_or_default()
}

#[tauri::command]
pub fn uninstall_app(id: String) -> Result<(), String> {
    apps::uninstall(&id)
}

#[tauri::command]
pub fn list_power_plans() -> Vec<power::Plan> {
    power::list()
}

#[tauri::command]
pub fn set_power_plan(guid: String) -> Result<(), String> {
    power::set_active(&guid)
}

#[tauri::command]
pub fn add_ultimate_plan() -> Result<(), String> {
    power::add_ultimate()
}

#[tauri::command]
pub async fn pick_force_delete(window: tauri::WebviewWindow, folder: bool) -> Result<Vec<String>, String> {
    let owner = window.hwnd().map_err(|e| e.to_string())?.0 as isize;
    tauri::async_runtime::spawn_blocking(move || force_delete::pick(folder, owner))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn prepare_force_delete(app: AppHandle, paths: Vec<String>) -> Result<force_delete::Preview, String> {
    tauri::async_runtime::spawn_blocking(move || app.state::<Care>().force_delete.prepare(paths))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn execute_force_delete(app: AppHandle, token: String, mode: String) -> Result<force_delete::Outcome, String> {
    tauri::async_runtime::spawn_blocking(move || app.state::<Care>().force_delete.execute(&token, &mode))
        .await
        .map_err(|e| e.to_string())?
}

/// Windows' own tools. Only these ids are accepted.
#[tauri::command]
pub fn run_tool(tool: String) -> Result<(), String> {
    let (verb, file, params) = match tool.as_str() {
        "repair" => ("runas", "cmd.exe", "/k DISM /Online /Cleanup-Image /RestoreHealth && sfc /scannow"),
        "restore" => (
            "runas",
            "powershell.exe",
            "-NoProfile -NoExit -Command \"Checkpoint-Computer -Description 'Xpace' -RestorePointType MODIFY_SETTINGS; 'Restore point created.'\"",
        ),
        "defrag" => ("open", "dfrgui.exe", ""),
        "visual" => ("open", "SystemPropertiesPerformance.exe", ""),
        "gamemode" => ("open", "ms-settings:gaming-gamemode", ""),
        "storage" => ("open", "ms-settings:storagesense", ""),
        "update" => ("open", "ms-settings:windowsupdate", ""),
        "taskmgr" => ("open", "taskmgr.exe", ""),
        "cleanmgr" => ("open", "cleanmgr.exe", ""),
        "devmgmt" => ("open", "devmgmt.msc", ""),
        _ => return Err("unknown tool".into()),
    };
    if win::shell(verb, file, params) {
        Ok(())
    } else {
        Err("cancelled".into())
    }
}

/// Relaunches Xpace with a UAC prompt; this copy closes if the user accepts.
#[tauri::command]
pub fn restart_as_admin(app: AppHandle) -> Result<(), String> {
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    if win::shell("runas", &exe.display().to_string(), "") {
        app.exit(0);
        Ok(())
    } else {
        Err("cancelled".into())
    }
}

#[tauri::command]
pub fn is_admin() -> bool {
    win::is_admin()
}

/// Evidence from the Windows storage provider. Empty/failed/unknown reads are
/// never represented as a successful all-clear.
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DiskHealth {
    state: &'static str,
    checked: usize,
    unknown: usize,
    critical: bool,
    problems: Vec<String>,
}

impl Default for DiskHealth {
    fn default() -> Self {
        Self { state: "pending", checked: 0, unknown: 0, critical: false, problems: Vec::new() }
    }
}

fn health_code(value: Option<&Variant>) -> Option<i64> {
    match value {
        Some(Variant::UI1(v)) => Some(*v as i64),
        Some(Variant::UI2(v)) => Some(*v as i64),
        Some(Variant::UI4(v)) => Some(*v as i64),
        Some(Variant::I2(v)) => Some(*v as i64),
        Some(Variant::I4(v)) => Some(*v as i64),
        _ => None,
    }
}

fn classify_disks(rows: &[HashMap<String, Variant>]) -> DiskHealth {
    let mut health = DiskHealth::default();
    for (index, row) in rows.iter().enumerate() {
        match health_code(row.get("HealthStatus")) {
            Some(code @ 0..=2) => {
                health.checked += 1;
                if code != 0 {
                    health.critical |= code == 2;
                    let name = match row.get("FriendlyName") {
                        Some(Variant::String(name)) if !name.trim().is_empty() => name.clone(),
                        _ => format!("Physical disk {}", index + 1),
                    };
                    health.problems.push(name);
                }
            }
            _ => health.unknown += 1,
        }
    }
    health.state = if health.checked == 0 { "unavailable" }
        else if health.unknown > 0 { "partial" } else { "ready" };
    health
}

pub fn disk_health() -> DiskHealth {
    let unavailable = || classify_disks(&[]);
    let Ok(com) = COMLibrary::new() else { return unavailable() };
    let Ok(con) = WMIConnection::with_namespace_path("ROOT\\Microsoft\\Windows\\Storage", com) else {
        return unavailable();
    };
    match con.raw_query::<HashMap<String, Variant>>("SELECT FriendlyName, HealthStatus FROM MSFT_PhysicalDisk") {
        Ok(rows) => classify_disks(&rows),
        Err(_) => unavailable(),
    }
}

/// Query without blocking the overview; publish pending and final evidence.
pub fn check_disks(app: AppHandle) {
    if app.state::<Care>().checking_disks.swap(true, Ordering::SeqCst) { return; }
    let pending = DiskHealth::default();
    *app.state::<Care>().disk_health.lock().unwrap() = pending.clone();
    let _ = app.emit("drive-health", pending);
    std::thread::spawn(move || {
        let result = disk_health();
        let care = app.state::<Care>();
        *care.disk_health.lock().unwrap() = result.clone();
        let _ = app.emit("drive-health", result);
        // Publish before allowing another request, so an older result cannot
        // overtake the next request's pending event.
        care.checking_disks.store(false, Ordering::SeqCst);
    });
}

#[cfg(test)]
mod diagnosis_tests {
    use super::*;
    fn disk(code: Option<u16>) -> HashMap<String, Variant> {
        let mut row = HashMap::new();
        if let Some(code) = code { row.insert("HealthStatus".into(), Variant::UI2(code)); }
        row
    }
    #[test]
    fn empty_unknown_and_missing_health_are_not_healthy() {
        assert_eq!(classify_disks(&[]).state, "unavailable");
        let health = classify_disks(&[disk(Some(5)), disk(None)]);
        assert_eq!((health.state, health.checked, health.unknown), ("unavailable", 0, 2));
    }
    #[test]
    fn partial_coverage_does_not_become_an_all_clear() {
        let health = classify_disks(&[disk(Some(0)), disk(Some(5))]);
        assert_eq!((health.state, health.checked, health.unknown), ("partial", 1, 1));
    }
    #[test]
    fn warning_and_unhealthy_are_distinct_and_keep_missing_names_visible() {
        let warning = classify_disks(&[disk(Some(1))]);
        assert!(!warning.critical && warning.problems.len() == 1);
        let critical = classify_disks(&[disk(Some(2))]);
        assert!(critical.critical && critical.problems.len() == 1);
        let healthy = classify_disks(&[disk(Some(0))]);
        assert_eq!(healthy.state, "ready");
        assert!(healthy.problems.is_empty());
    }
}
