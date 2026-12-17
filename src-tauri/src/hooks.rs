use std::sync::atomic::{AtomicBool, AtomicIsize, Ordering};
use std::sync::mpsc::{self, Sender};
use std::sync::{Arc, Mutex, OnceLock};
use std::thread;
use std::time::Instant;

use tauri::{AppHandle, Emitter};
use windows_sys::Win32::Foundation::{LPARAM, LRESULT, WPARAM};
use windows_sys::Win32::System::LibraryLoader::GetModuleHandleW;
use windows_sys::Win32::UI::WindowsAndMessaging::{
    CallNextHookEx, DispatchMessageW, GetMessageW, SetWindowsHookExW, TranslateMessage,
    UnhookWindowsHookEx, HHOOK, KBDLLHOOKSTRUCT, MSG, MSLLHOOKSTRUCT, WH_KEYBOARD_LL, WH_MOUSE_LL,
    WM_KEYDOWN, WM_KEYUP, WM_LBUTTONDOWN, WM_RBUTTONDOWN, WM_SYSKEYDOWN, WM_SYSKEYUP,
};

use crate::models::{RecordedClickEvent, StepKind};
use crate::win32_input::{parse_hotkey, point_in_hwnd, HotkeyBinding};

#[derive(Debug, Clone)]
pub enum HookEvent {
    MouseRecorded(RecordedClickEvent),
    HotkeyStart,
    HotkeyStop,
    HotkeyRecord,
}

#[derive(Debug, Clone, Default)]
struct HotkeyConfig {
    start: Option<HotkeyBinding>,
    stop: Option<HotkeyBinding>,
    record: Option<HotkeyBinding>,
}

pub struct HookController {
    recording: AtomicBool,
    capture_mode: AtomicBool,
    window_hwnd: AtomicIsize,
    hotkeys: Mutex<HotkeyConfig>,
    last_click_time: Mutex<Option<Instant>>,
    last_triggered_vk: Mutex<Option<u32>>,
    stop_flag: Arc<AtomicBool>,
    tx: Mutex<Option<Sender<HookEvent>>>,
}

static GLOBAL_HOOK_STATE: OnceLock<Arc<HookController>> = OnceLock::new();

impl HookController {
    pub fn init(app: AppHandle, stop_flag: Arc<AtomicBool>) -> Arc<Self> {
        if let Some(existing) = GLOBAL_HOOK_STATE.get() {
            return existing.clone();
        }

        let (tx, rx) = mpsc::channel::<HookEvent>();
        let controller = Arc::new(Self {
            recording: AtomicBool::new(false),
            capture_mode: AtomicBool::new(false),
            window_hwnd: AtomicIsize::new(0),
            hotkeys: Mutex::new(HotkeyConfig {
                start: parse_hotkey("F6"),
                stop: parse_hotkey("F7"),
                record: parse_hotkey("F8"),
            }),
            last_click_time: Mutex::new(None),
            last_triggered_vk: Mutex::new(None),
            stop_flag,
            tx: Mutex::new(Some(tx)),
        });

        let _ = GLOBAL_HOOK_STATE.set(controller.clone());

        // Event dispatcher thread: keeps Win32 hook callbacks non-blocking (<1us)
        let app_clone = app.clone();
        thread::spawn(move || {
            while let Ok(evt) = rx.recv() {
                match evt {
                    HookEvent::MouseRecorded(payload) => {
                        let _ = app_clone.emit("mouse-recorded", payload);
                    }
                    HookEvent::HotkeyStart => {
                        let _ = app_clone.emit("hotkey-start", ());
                    }
                    HookEvent::HotkeyStop => {
                        let _ = app_clone.emit("hotkey-stop", ());
                    }
                    HookEvent::HotkeyRecord => {
                        let _ = app_clone.emit("hotkey-record", ());
                    }
                }
            }
        });

        // Dedicated OS thread running Win32 WH_MOUSE_LL + WH_KEYBOARD_LL message pump
        thread::spawn(move || unsafe {
            let hmod = GetModuleHandleW(std::ptr::null());
            let mouse_hook: HHOOK = SetWindowsHookExW(WH_MOUSE_LL, Some(mouse_hook_proc), hmod, 0);
            let kbd_hook: HHOOK =
                SetWindowsHookExW(WH_KEYBOARD_LL, Some(keyboard_hook_proc), hmod, 0);

            let mut msg: MSG = std::mem::zeroed();
            while GetMessageW(&mut msg, std::ptr::null_mut(), 0, 0) > 0 {
                TranslateMessage(&msg);
                DispatchMessageW(&msg);
            }

            if !mouse_hook.is_null() {
                UnhookWindowsHookEx(mouse_hook);
            }
            if !kbd_hook.is_null() {
                UnhookWindowsHookEx(kbd_hook);
            }
        });

        controller
    }

    pub fn set_window_hwnd(&self, hwnd: isize) {
        self.window_hwnd.store(hwnd, Ordering::SeqCst);
    }

    pub fn set_recording(&self, active: bool) {
        self.recording.store(active, Ordering::SeqCst);
        if let Ok(mut guard) = self.last_click_time.lock() {
            *guard = if active { Some(Instant::now()) } else { None };
        }
    }

    pub fn is_recording(&self) -> bool {
        self.recording.load(Ordering::SeqCst)
    }

    pub fn set_capture_mode(&self, capturing: bool) {
        self.capture_mode.store(capturing, Ordering::SeqCst);
    }

    pub fn update_hotkeys(&self, start: &str, stop: &str, record: &str) {
        if let Ok(mut guard) = self.hotkeys.lock() {
            guard.start = parse_hotkey(start);
            guard.stop = parse_hotkey(stop);
            guard.record = parse_hotkey(record);
        }
    }

    fn emit(&self, evt: HookEvent) {
        if let Ok(guard) = self.tx.try_lock() {
            if let Some(sender) = guard.as_ref() {
                let _ = sender.send(evt);
            }
        }
    }
}

unsafe extern "system" fn mouse_hook_proc(code: i32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
    if code >= 0 {
        let msg = wparam as u32;
        if msg == WM_LBUTTONDOWN || msg == WM_RBUTTONDOWN {
            if let Some(ctrl) = GLOBAL_HOOK_STATE.get() {
                if ctrl.recording.load(Ordering::SeqCst) {
                    let info = &*(lparam as *const MSLLHOOKSTRUCT);
                    let x = info.pt.x;
                    let y = info.pt.y;
                    let hwnd = ctrl.window_hwnd.load(Ordering::SeqCst);

                    // Ignore clicks inside our own AutoClick Pro window (so clicking "Dừng ghi" isn't recorded)
                    if !point_in_hwnd(hwnd, x, y) {
                        let now = Instant::now();
                        let delay_ms = if let Ok(mut guard) = ctrl.last_click_time.try_lock() {
                            let d = match *guard {
                                Some(prev) => now.duration_since(prev).as_millis() as u64,
                                None => 300,
                            };
                            *guard = Some(now);
                            d.clamp(80, 10_000)
                        } else {
                            300
                        };

                        let kind = if msg == WM_RBUTTONDOWN {
                            StepKind::RightClick
                        } else {
                            StepKind::LeftClick
                        };

                        ctrl.emit(HookEvent::MouseRecorded(RecordedClickEvent {
                            kind,
                            x,
                            y,
                            delay_ms,
                        }));
                    }
                }
            }
        }
    }
    CallNextHookEx(std::ptr::null_mut(), code, wparam, lparam)
}

unsafe extern "system" fn keyboard_hook_proc(code: i32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
    if code >= 0 {
        let msg = wparam as u32;
        let info = &*(lparam as *const KBDLLHOOKSTRUCT);
        let vk = info.vkCode;

        if let Some(ctrl) = GLOBAL_HOOK_STATE.get() {
            if msg == WM_KEYUP || msg == WM_SYSKEYUP {
                if let Ok(mut last) = ctrl.last_triggered_vk.try_lock() {
                    if *last == Some(vk) {
                        *last = None;
                    }
                }
            } else if (msg == WM_KEYDOWN || msg == WM_SYSKEYDOWN)
                && !ctrl.capture_mode.load(Ordering::SeqCst)
            {
                let already_down = ctrl
                    .last_triggered_vk
                    .try_lock()
                    .map(|g| *g == Some(vk))
                    .unwrap_or(false);

                if !already_down {
                    if let Ok(hk) = ctrl.hotkeys.try_lock() {
                        if hk.stop.map(|b| b.matches(vk)).unwrap_or(false) {
                            ctrl.stop_flag.store(true, Ordering::SeqCst);
                            if ctrl.recording.swap(false, Ordering::SeqCst) {
                                // Stopped recording via stop hotkey
                            }
                            if let Ok(mut last) = ctrl.last_triggered_vk.try_lock() {
                                *last = Some(vk);
                            }
                            ctrl.emit(HookEvent::HotkeyStop);
                        } else if hk.start.map(|b| b.matches(vk)).unwrap_or(false) {
                            if let Ok(mut last) = ctrl.last_triggered_vk.try_lock() {
                                *last = Some(vk);
                            }
                            ctrl.emit(HookEvent::HotkeyStart);
                        } else if hk.record.map(|b| b.matches(vk)).unwrap_or(false) {
                            if let Ok(mut last) = ctrl.last_triggered_vk.try_lock() {
                                *last = Some(vk);
                            }
                            ctrl.emit(HookEvent::HotkeyRecord);
                        }
                    }
                }
            }
        }
    }
    CallNextHookEx(std::ptr::null_mut(), code, wparam, lparam)
}
