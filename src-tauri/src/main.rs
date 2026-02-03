#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod license;

use license::LicenseStatus;

#[tauri::command]
fn get_hwid() -> Result<String, String> {
    license::get_hwid()
}

#[tauri::command]
fn check_license(app: tauri::AppHandle) -> Result<bool, String> {
    license::check_license(&app)
}

#[tauri::command]
fn license_status(app: tauri::AppHandle) -> Result<LicenseStatus, String> {
    license::license_status(&app)
}

#[tauri::command]
fn activate_license(app: tauri::AppHandle, license_content: String) -> Result<LicenseStatus, String> {
    license::activate_license(&app, &license_content)
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            get_hwid,
            check_license,
            license_status,
            activate_license
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
