use std::ffi::c_void;
use std::mem::size_of;
use std::ptr::copy_nonoverlapping;
use std::sync::atomic::{AtomicBool, Ordering};
use std::thread;
use std::time::Duration;

use windows_sys::Win32::Foundation::{HWND, POINT, RECT};
use windows_sys::Win32::System::DataExchange::{
    CloseClipboard, EmptyClipboard, GetClipboardData, OpenClipboard, SetClipboardData,
};
use windows_sys::Win32::System::Memory::{GlobalAlloc, GlobalLock, GlobalUnlock, GMEM_MOVEABLE};
use windows_sys::Win32::UI::Input::KeyboardAndMouse::{
    GetAsyncKeyState, SendInput, INPUT, INPUT_0, INPUT_KEYBOARD, INPUT_MOUSE, KEYBDINPUT,
    KEYEVENTF_KEYUP, MOUSEEVENTF_ABSOLUTE, MOUSEEVENTF_LEFTDOWN, MOUSEEVENTF_LEFTUP,
    MOUSEEVENTF_MOVE, MOUSEEVENTF_RIGHTDOWN, MOUSEEVENTF_RIGHTUP, MOUSEEVENTF_VIRTUALDESK,
    MOUSEINPUT, VK_CONTROL, VK_DELETE, VK_MENU, VK_RETURN, VK_SHIFT,
};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    GetCursorPos, GetSystemMetrics, GetWindowRect, SetCursorPos, SM_CXVIRTUALSCREEN,
    SM_CYVIRTUALSCREEN, SM_XVIRTUALSCREEN, SM_YVIRTUALSCREEN,
};

const CF_UNICODETEXT: u32 = 13;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct HotkeyBinding {
    pub ctrl: bool,
    pub alt: bool,
    pub shift: bool,
    pub vk: u32,
}

impl HotkeyBinding {
    pub fn matches(&self, vk: u32) -> bool {
        if vk != self.vk {
            return false;
        }
        unsafe {
            let ctrl_down = (GetAsyncKeyState(VK_CONTROL as i32) as u16 & 0x8000) != 0;
            let alt_down = (GetAsyncKeyState(VK_MENU as i32) as u16 & 0x8000) != 0;
            let shift_down = (GetAsyncKeyState(VK_SHIFT as i32) as u16 & 0x8000) != 0;
            ctrl_down == self.ctrl && alt_down == self.alt && shift_down == self.shift
        }
    }
}

pub fn parse_hotkey(raw: &str) -> Option<HotkeyBinding> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return None;
    }

    let mut ctrl = false;
    let mut alt = false;
    let mut shift = false;
    let mut key_token: Option<String> = None;

    for part in trimmed.split('+') {
        let token = part.trim().to_uppercase();
        if token.is_empty() {
            continue;
        }
        match token.as_str() {
            "CTRL" | "CONTROL" => ctrl = true,
            "ALT" => alt = true,
            "SHIFT" => shift = true,
            _ => key_token = Some(token),
        }
    }

    let key = key_token?;
    let vk = token_to_vk(&key)?;
    Some(HotkeyBinding {
        ctrl,
        alt,
        shift,
        vk,
    })
}

fn token_to_vk(token: &str) -> Option<u32> {
    match token {
        "F1" => Some(0x70),
        "F2" => Some(0x71),
        "F3" => Some(0x72),
        "F4" => Some(0x73),
        "F5" => Some(0x74),
        "F6" => Some(0x75),
        "F7" => Some(0x76),
        "F8" => Some(0x77),
        "F9" => Some(0x78),
        "F10" => Some(0x79),
        "F11" => Some(0x7A),
        "F12" => Some(0x7B),
        "ESC" | "ESCAPE" => Some(0x1B),
        "SPACE" | "SPACEBAR" => Some(0x20),
        "ENTER" | "RETURN" => Some(0x0D),
        "TAB" => Some(0x09),
        "BACKSPACE" => Some(0x08),
        "DELETE" | "DEL" => Some(0x2E),
        "INSERT" | "INS" => Some(0x2D),
        "HOME" => Some(0x24),
        "END" => Some(0x23),
        "PAGEUP" | "PGUP" => Some(0x21),
        "PAGEDOWN" | "PGDN" => Some(0x22),
        "PAUSE" => Some(0x13),
        "UP" | "ARROWUP" => Some(0x26),
        "DOWN" | "ARROWDOWN" => Some(0x28),
        "LEFT" | "ARROWLEFT" => Some(0x25),
        "RIGHT" | "ARROWRIGHT" => Some(0x27),
        "NUMPAD0" => Some(0x60),
        "NUMPAD1" => Some(0x61),
        "NUMPAD2" => Some(0x62),
        "NUMPAD3" => Some(0x63),
        "NUMPAD4" => Some(0x64),
        "NUMPAD5" => Some(0x65),
        "NUMPAD6" => Some(0x66),
        "NUMPAD7" => Some(0x67),
        "NUMPAD8" => Some(0x68),
        "NUMPAD9" => Some(0x69),
        _ if token.len() == 1 => {
            let b = token.as_bytes()[0];
            if b.is_ascii_uppercase() || b.is_ascii_digit() {
                Some(b as u32)
            } else {
                None
            }
        }
        _ => None,
    }
}

pub fn interruptible_sleep(ms: u64, stop_flag: &AtomicBool) -> bool {
    if ms == 0 {
        return !stop_flag.load(Ordering::SeqCst);
    }
    let mut remaining = ms;
    while remaining > 0 {
        if stop_flag.load(Ordering::SeqCst) {
            return false;
        }
        let chunk = remaining.min(20);
        thread::sleep(Duration::from_millis(chunk));
        remaining -= chunk;
    }
    !stop_flag.load(Ordering::SeqCst)
}

pub fn get_cursor_pos() -> (i32, i32) {
    let mut pt = POINT { x: 0, y: 0 };
    unsafe {
        GetCursorPos(&mut pt);
    }
    (pt.x, pt.y)
}

pub fn point_in_hwnd(hwnd: isize, x: i32, y: i32) -> bool {
    if hwnd == 0 {
        return false;
    }
    let mut rect = RECT {
        left: 0,
        top: 0,
        right: 0,
        bottom: 0,
    };
    unsafe {
        if GetWindowRect(hwnd as HWND, &mut rect) == 0 {
            return false;
        }
    }
    x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom
}

fn to_virtual_absolute(x: i32, y: i32) -> (i32, i32) {
    unsafe {
        let vx = GetSystemMetrics(SM_XVIRTUALSCREEN);
        let vy = GetSystemMetrics(SM_YVIRTUALSCREEN);
        let vw = GetSystemMetrics(SM_CXVIRTUALSCREEN).max(1);
        let vh = GetSystemMetrics(SM_CYVIRTUALSCREEN).max(1);

        let nx = (((x - vx) as f64) * 65535.0 / ((vw - 1).max(1) as f64)).round() as i32;
        let ny = (((y - vy) as f64) * 65535.0 / ((vh - 1).max(1) as f64)).round() as i32;
        (nx.clamp(0, 65535), ny.clamp(0, 65535))
    }
}

fn send_mouse_input(dx: i32, dy: i32, flags: u32) {
    let input = INPUT {
        r#type: INPUT_MOUSE,
        Anonymous: INPUT_0 {
            mi: MOUSEINPUT {
                dx,
                dy,
                mouseData: 0,
                dwFlags: flags,
                time: 0,
                dwExtraInfo: 0,
            },
        },
    };
    unsafe {
        SendInput(1, &input, size_of::<INPUT>() as i32);
    }
}

pub fn perform_click(x: i32, y: i32, right_button: bool, double_click: bool) {
    unsafe {
        SetCursorPos(x, y);
    }
    let (ax, ay) = to_virtual_absolute(x, y);
    send_mouse_input(
        ax,
        ay,
        MOUSEEVENTF_MOVE | MOUSEEVENTF_ABSOLUTE | MOUSEEVENTF_VIRTUALDESK,
    );
    thread::sleep(Duration::from_millis(15));

    let (down_flag, up_flag) = if right_button {
        (MOUSEEVENTF_RIGHTDOWN, MOUSEEVENTF_RIGHTUP)
    } else {
        (MOUSEEVENTF_LEFTDOWN, MOUSEEVENTF_LEFTUP)
    };

    let clicks = if double_click { 2 } else { 1 };
    for i in 0..clicks {
        send_mouse_input(ax, ay, down_flag);
        thread::sleep(Duration::from_millis(18));
        send_mouse_input(ax, ay, up_flag);
        if i + 1 < clicks {
            thread::sleep(Duration::from_millis(45));
        }
    }
}

fn send_key_event(vk: u16, key_up: bool) {
    let input = INPUT {
        r#type: INPUT_KEYBOARD,
        Anonymous: INPUT_0 {
            ki: KEYBDINPUT {
                wVk: vk,
                wScan: 0,
                dwFlags: if key_up { KEYEVENTF_KEYUP } else { 0 },
                time: 0,
                dwExtraInfo: 0,
            },
        },
    };
    unsafe {
        SendInput(1, &input, size_of::<INPUT>() as i32);
    }
}

pub fn send_single_key(vk: u16) {
    send_key_event(vk, false);
    thread::sleep(Duration::from_millis(18));
    send_key_event(vk, true);
}

pub fn send_ctrl_combo(vk: u16) {
    send_key_event(VK_CONTROL, false);
    thread::sleep(Duration::from_millis(18));
    send_key_event(vk, false);
    thread::sleep(Duration::from_millis(22));
    send_key_event(vk, true);
    thread::sleep(Duration::from_millis(18));
    send_key_event(VK_CONTROL, true);
}

pub fn set_clipboard_unicode(text: &str) -> Result<(), String> {
    let utf16: Vec<u16> = text.encode_utf16().chain(std::iter::once(0)).collect();
    let byte_len = utf16.len() * size_of::<u16>();

    unsafe {
        let mut opened = false;
        for _ in 0..10 {
            if OpenClipboard(std::ptr::null_mut()) != 0 {
                opened = true;
                break;
            }
            thread::sleep(Duration::from_millis(15));
        }
        if !opened {
            return Err("Không thể mở Clipboard Windows (đang bị ứng dụng khác khóa).".to_string());
        }

        if EmptyClipboard() == 0 {
            CloseClipboard();
            return Err("Không thể làm sạch Clipboard.".to_string());
        }

        let hmem = GlobalAlloc(GMEM_MOVEABLE, byte_len);
        if hmem.is_null() {
            CloseClipboard();
            return Err("Không thể cấp phát bộ nhớ cho Clipboard.".to_string());
        }

        let ptr = GlobalLock(hmem) as *mut u16;
        if ptr.is_null() {
            CloseClipboard();
            return Err("Không thể khóa bộ nhớ Clipboard.".to_string());
        }

        copy_nonoverlapping(utf16.as_ptr(), ptr, utf16.len());
        GlobalUnlock(hmem);

        let res = SetClipboardData(CF_UNICODETEXT, hmem as *mut c_void);
        CloseClipboard();

        if res.is_null() {
            return Err("Không thể ghi dữ liệu vào Clipboard.".to_string());
        }
    }
    Ok(())
}

pub fn get_clipboard_unicode() -> Result<String, String> {
    unsafe {
        let mut opened = false;
        for _ in 0..8 {
            if OpenClipboard(std::ptr::null_mut()) != 0 {
                opened = true;
                break;
            }
            thread::sleep(Duration::from_millis(12));
        }
        if !opened {
            return Err("Không thể mở Clipboard.".to_string());
        }

        let handle = GetClipboardData(CF_UNICODETEXT);
        if handle.is_null() {
            CloseClipboard();
            return Ok(String::new());
        }

        let ptr = GlobalLock(handle) as *const u16;
        if ptr.is_null() {
            CloseClipboard();
            return Ok(String::new());
        }

        let mut len = 0usize;
        while *ptr.add(len) != 0 {
            len += 1;
        }
        let slice = std::slice::from_raw_parts(ptr, len);
        let result = String::from_utf16_lossy(slice);

        GlobalUnlock(handle);
        CloseClipboard();
        Ok(result)
    }
}

pub fn paste_code_sequence(
    code: &str,
    clear_before: bool,
    press_enter: bool,
    stop_flag: &AtomicBool,
) -> Result<(), String> {
    set_clipboard_unicode(code)?;
    if !interruptible_sleep(45, stop_flag) {
        return Ok(());
    }

    if clear_before {
        send_ctrl_combo(0x41); // Ctrl+A
        if !interruptible_sleep(35, stop_flag) {
            return Ok(());
        }
        send_single_key(VK_DELETE);
        if !interruptible_sleep(35, stop_flag) {
            return Ok(());
        }
    }

    send_ctrl_combo(0x56); // Ctrl+V
    if !interruptible_sleep(55, stop_flag) {
        return Ok(());
    }

    if press_enter {
        send_single_key(VK_RETURN);
        let _ = interruptible_sleep(45, stop_flag);
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_single_function_and_special_hotkeys() {
        let f6 = parse_hotkey("F6").expect("F6 should parse");
        assert!(!f6.ctrl && !f6.alt && !f6.shift && f6.vk == 0x75);

        let esc = parse_hotkey("esc").expect("esc should parse");
        assert!(!esc.ctrl && !esc.alt && !esc.shift && esc.vk == 0x1B);

        let space = parse_hotkey("SPACE").expect("SPACE should parse");
        assert!(space.vk == 0x20);
    }

    #[test]
    fn parses_modifier_combo_hotkeys() {
        let combo = parse_hotkey("Ctrl + Shift + S").expect("combo should parse");
        assert!(combo.ctrl && combo.shift && !combo.alt && combo.vk == b'S' as u32);

        let alt_num = parse_hotkey("ALT+1").expect("ALT+1 should parse");
        assert!(!alt_num.ctrl && alt_num.alt && !alt_num.shift && alt_num.vk == b'1' as u32);
    }

    #[test]
    fn rejects_invalid_hotkeys() {
        assert!(parse_hotkey("").is_none());
        assert!(parse_hotkey("CTRL+").is_none());
        assert!(parse_hotkey("UNKNOWNKEY").is_none());
    }
}
