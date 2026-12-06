#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

#[cfg(target_os = "windows")]
mod windows_vault {
    use keyring::Entry;

    const SERVICE: &str = "com.rwandaai.cryptoharvest";
    const ALLOWED_KEY: &str = "crypto-harvest-device-credential";

    fn entry(key: &str) -> Result<Entry, String> {
        if key != ALLOWED_KEY {
            return Err("Unsupported credential key".to_string());
        }
        Entry::new(SERVICE, ALLOWED_KEY).map_err(|_| "Windows credential vault unavailable".to_string())
    }

    #[tauri::command]
    pub fn credential_get(key: String) -> Result<Option<String>, String> {
        match entry(&key)?.get_password() {
            Ok(value) => Ok(Some(value)),
            Err(keyring::Error::NoEntry) => Ok(None),
            Err(_) => Err("Could not read the Windows credential vault".to_string()),
        }
    }

    #[tauri::command]
    pub fn credential_set(key: String, value: String) -> Result<(), String> {
        if value.len() < 32 || value.len() > 4096 {
            return Err("Credential value has an invalid format".to_string());
        }
        entry(&key)?
            .set_password(&value)
            .map_err(|_| "Could not store the credential in Windows Credential Manager".to_string())
    }

    #[tauri::command]
    pub fn credential_delete(key: String) -> Result<(), String> {
        match entry(&key)?.delete_credential() {
            Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
            Err(_) => Err("Could not delete the Windows credential".to_string()),
        }
    }
}

fn main() {
    #[cfg(target_os = "windows")]
    {
        use windows_vault::{credential_delete, credential_get, credential_set};

        tauri::Builder::default()
            .invoke_handler(tauri::generate_handler![
                credential_get,
                credential_set,
                credential_delete
            ])
            .run(tauri::generate_context!())
            .expect("error while running Crypto Harvest Hub desktop host");
    }

    #[cfg(not(target_os = "windows"))]
    {
        eprintln!("Crypto Harvest Hub desktop companion currently supports Windows only.");
    }
}
