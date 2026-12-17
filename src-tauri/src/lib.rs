mod hooks;
mod models;
mod runner;
mod win32_input;

use std::fs;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;

use tauri::{AppHandle, Manager, State, WebviewWindow};

use hooks::HookController;
use models::{AppSettings, MacroStep, PersistedState, WaybillItem};
use runner::ExecutionRunner;

struct AppState {
    hooks: Arc<HookController>,
    runner: ExecutionRunner,
    config_path: PathBuf,
}

fn resolve_config_path(app: &AppHandle) -> PathBuf {
    let dir = app
        .path()
        .app_config_dir()
        .unwrap_or_else(|_| std::env::current_dir().unwrap_or_else(|_| PathBuf::from(".")));
    let _ = fs::create_dir_all(&dir);
    dir.join("autoclick_pro_state.json")
}

#[tauri::command]
fn load_state(state: State<'_, AppState>) -> Result<PersistedState, String> {
    if !state.config_path.exists() {
        return Ok(PersistedState::default());
    }
    let raw = fs::read_to_string(&state.config_path)
        .map_err(|e| format!("Không đọc được cấu hình: {}", e))?;
    let parsed: PersistedState = serde_json::from_str(&raw).unwrap_or_default();
    state.hooks.update_hotkeys(
        &parsed.settings.start_hotkey,
        &parsed.settings.stop_hotkey,
        &parsed.settings.record_hotkey,
    );
    Ok(parsed)
}

#[tauri::command]
fn save_state(state: State<'_, AppState>, payload: PersistedState) -> Result<(), String> {
    state.hooks.update_hotkeys(
        &payload.settings.start_hotkey,
        &payload.settings.stop_hotkey,
        &payload.settings.record_hotkey,
    );
    let json = serde_json::to_string_pretty(&payload)
        .map_err(|e| format!("Lỗi tuần tự hóa JSON: {}", e))?;
    fs::write(&state.config_path, json).map_err(|e| format!("Không lưu được cấu hình: {}", e))
}

#[tauri::command]
fn start_recording(window: WebviewWindow, state: State<'_, AppState>) -> Result<(), String> {
    if state.runner.is_running.load(Ordering::SeqCst) {
        return Err("Hãy dừng chạy trước khi ghi thao tác chuột.".to_string());
    }
    if let Ok(hwnd) = window.hwnd() {
        state.hooks.set_window_hwnd(hwnd.0 as isize);
    }
    state.hooks.set_recording(true);
    Ok(())
}

#[tauri::command]
fn stop_recording(state: State<'_, AppState>) -> Result<(), String> {
    state.hooks.set_recording(false);
    Ok(())
}

#[tauri::command]
fn set_hotkey_capture_mode(state: State<'_, AppState>, capturing: bool) -> Result<(), String> {
    state.hooks.set_capture_mode(capturing);
    Ok(())
}

#[tauri::command]
fn update_hotkeys(
    state: State<'_, AppState>,
    start_hotkey: String,
    stop_hotkey: String,
    record_hotkey: String,
) -> Result<(), String> {
    state
        .hooks
        .update_hotkeys(&start_hotkey, &stop_hotkey, &record_hotkey);
    Ok(())
}

#[tauri::command]
fn start_click_only(
    app: AppHandle,
    state: State<'_, AppState>,
    steps: Vec<MacroStep>,
    settings: AppSettings,
) -> Result<(), String> {
    if state.hooks.is_recording() {
        state.hooks.set_recording(false);
    }
    state.runner.start_click_only(app, steps, settings)
}

#[tauri::command]
fn start_paste_codes(
    app: AppHandle,
    state: State<'_, AppState>,
    steps: Vec<MacroStep>,
    codes: Vec<WaybillItem>,
    settings: AppSettings,
    single_only: bool,
) -> Result<(), String> {
    if state.hooks.is_recording() {
        state.hooks.set_recording(false);
    }
    state
        .runner
        .start_paste_codes(app, steps, codes, settings, single_only)
}

#[tauri::command]
fn stop_execution(state: State<'_, AppState>) -> Result<(), String> {
    state.runner.stop();
    state.hooks.set_recording(false);
    Ok(())
}

#[tauri::command]
fn read_clipboard() -> Result<String, String> {
    win32_input::get_clipboard_unicode()
}

#[tauri::command]
fn get_cursor_position() -> (i32, i32) {
    win32_input::get_cursor_pos()
}

#[tauri::command]
fn set_always_on_top(window: WebviewWindow, enabled: bool) -> Result<(), String> {
    window
        .set_always_on_top(enabled)
        .map_err(|e| format!("Không thể đổi trạng thái Always On Top: {}", e))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let handle = app.handle().clone();
            let stop_flag = Arc::new(AtomicBool::new(false));
            let hooks = HookController::init(handle.clone(), stop_flag.clone());
            let runner = ExecutionRunner::new(stop_flag);
            let config_path = resolve_config_path(&handle);

            if let Some(win) = app.get_webview_window("main") {
                if let Ok(hwnd) = win.hwnd() {
                    hooks.set_window_hwnd(hwnd.0 as isize);
                }
            }

            app.manage(AppState {
                hooks,
                runner,
                config_path,
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            load_state,
            save_state,
            start_recording,
            stop_recording,
            set_hotkey_capture_mode,
            update_hotkeys,
            start_click_only,
            start_paste_codes,
            stop_execution,
            read_clipboard,
            get_cursor_position,
            set_always_on_top,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
