use base64::{engine::general_purpose, Engine as _};
use chrono::{DateTime, NaiveDate, Utc};
use ed25519_dalek::{Signature, Verifier, VerifyingKey};
use machine_uid::get as machine_uid;
use serde::{Deserialize, Serialize};
use std::{fs, path::PathBuf};
use tauri::AppHandle;

const PUBLIC_KEY_B64: &str = "WdVMORAsHa3QFSh5hAcxcvkIHs0mLvtwMkk7hIq340c=";

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct LicensePayload {
    pub hwid: String,
    pub nombre_cliente: String,
    pub fecha_expiracion: String,
    pub tipo_licencia: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct LicenseFile {
    pub payload: LicensePayload,
    pub signature: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct LicenseStatus {
    pub valid: bool,
    pub code: String,
    pub message: String,
}

fn status(valid: bool, code: &str, message: &str) -> LicenseStatus {
    LicenseStatus {
        valid,
        code: code.to_string(),
        message: message.to_string(),
    }
}

pub fn get_hwid() -> Result<String, String> {
    machine_uid().map_err(|e| format!("HWID error: {e}"))
}

fn license_path(app: &AppHandle) -> Result<PathBuf, String> {
    let mut dir = tauri::api::path::app_config_dir(app.config())
        .ok_or("No se pudo obtener el directorio de configuración")?;
    fs::create_dir_all(&dir).map_err(|e| format!("No se pudo crear directorio: {e}"))?;
    dir.push("license.lic");
    Ok(dir)
}

fn parse_expiration(date_str: &str) -> Result<DateTime<Utc>, String> {
    if let Ok(dt) = DateTime::parse_from_rfc3339(date_str) {
        return Ok(dt.with_timezone(&Utc));
    }

    if let Ok(date) = NaiveDate::parse_from_str(date_str, "%Y-%m-%d") {
        return date
            .and_hms_opt(23, 59, 59)
            .map(|dt| DateTime::<Utc>::from_utc(dt, Utc))
            .ok_or("Fecha de expiración inválida".to_string());
    }

    Err("Formato de fecha inválido (use YYYY-MM-DD o RFC3339)".to_string())
}

fn verify_signature(payload: &LicensePayload, signature_b64: &str) -> Result<(), String> {
    let payload_bytes = serde_json::to_vec(payload)
        .map_err(|e| format!("Error serializando payload: {e}"))?;

    let pubkey_bytes = general_purpose::STANDARD
        .decode(PUBLIC_KEY_B64)
        .map_err(|_| "Llave pública inválida".to_string())?;
    let pubkey_array: [u8; 32] = pubkey_bytes
        .try_into()
        .map_err(|_| "Llave pública inválida (tamaño incorrecto)".to_string())?;

    let sig_bytes = general_purpose::STANDARD
        .decode(signature_b64)
        .map_err(|_| "Firma inválida (base64)".to_string())?;
    let sig_array: [u8; 64] = sig_bytes
        .try_into()
        .map_err(|_| "Firma inválida (tamaño incorrecto)".to_string())?;

    let verifying_key = VerifyingKey::from_bytes(&pubkey_array)
        .map_err(|_| "Llave pública inválida".to_string())?;
    let signature = Signature::from_bytes(&sig_array);

    verifying_key
        .verify(&payload_bytes, &signature)
        .map_err(|_| "Firma digital inválida".to_string())?;

    Ok(())
}

fn verify_license_content(license_content: &str, current_hwid: &str) -> LicenseStatus {
    let license: LicenseFile = match serde_json::from_str(license_content) {
        Ok(data) => data,
        Err(_) => return status(false, "invalid_format", "Formato de licencia inválido"),
    };

    if let Err(_) = verify_signature(&license.payload, &license.signature) {
        return status(false, "invalid_signature", "Licencia con firma inválida");
    }

    if license.payload.hwid != current_hwid {
        return status(false, "wrong_device", "Esta licencia no corresponde a este equipo");
    }

    let expiration = match parse_expiration(&license.payload.fecha_expiracion) {
        Ok(dt) => dt,
        Err(_) => return status(false, "invalid_expiration", "Fecha de expiración inválida"),
    };

    if Utc::now() > expiration {
        return status(false, "expired", "Licencia expirada");
    }

    status(true, "valid", "Licencia válida")
}

pub fn save_license(app: &AppHandle, content: &str) -> Result<(), String> {
    let path = license_path(app)?;
    fs::write(path, content).map_err(|e| format!("No se pudo guardar licencia: {e}"))
}

pub fn license_status(app: &AppHandle) -> Result<LicenseStatus, String> {
    let hwid = get_hwid()?;
    let path = license_path(app)?;

    if !path.exists() {
        return Ok(status(false, "missing", "Licencia no encontrada"));
    }

    let content = fs::read_to_string(path).map_err(|e| format!("No se pudo leer licencia: {e}"))?;
    Ok(verify_license_content(&content, &hwid))
}

pub fn check_license(app: &AppHandle) -> Result<bool, String> {
    Ok(license_status(app)?.valid)
}

pub fn activate_license(app: &AppHandle, license_content: &str) -> Result<LicenseStatus, String> {
    let hwid = get_hwid()?;
    let result = verify_license_content(license_content, &hwid);

    if result.valid {
        save_license(app, license_content)?;
    }

    Ok(result)
}
