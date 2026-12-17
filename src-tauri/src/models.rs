use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum StepKind {
    LeftClick,
    RightClick,
    DoubleClick,
    PasteCode,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MacroStep {
    pub id: String,
    pub kind: StepKind,
    pub x: i32,
    pub y: i32,
    pub delay_ms: u64,
    #[serde(default)]
    pub paste_after: bool,
    #[serde(default)]
    pub label: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum AppMode {
    ClickOnly,
    PasteCode,
}

impl Default for AppMode {
    fn default() -> Self {
        AppMode::ClickOnly
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WaybillItem {
    pub id: String,
    pub code: String,
    #[serde(default)]
    pub completed_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    pub start_hotkey: String,
    pub stop_hotkey: String,
    pub record_hotkey: String,
    pub use_recorded_delay: bool,
    pub default_delay_ms: u64,
    pub clear_before_paste: bool,
    pub press_enter_after_paste: bool,
    pub countdown_sec: u32,
    pub always_on_top: bool,
    pub loop_count: u32,
    pub theme: String,
    #[serde(default)]
    pub paste_single_mode: bool,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            start_hotkey: "F6".to_string(),
            stop_hotkey: "F7".to_string(),
            record_hotkey: "F8".to_string(),
            use_recorded_delay: false,
            default_delay_ms: 350,
            clear_before_paste: true,
            press_enter_after_paste: false,
            countdown_sec: 1,
            always_on_top: false,
            loop_count: 1,
            theme: "dark".to_string(),
            paste_single_mode: false,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct PersistedState {
    #[serde(default)]
    pub mode: AppMode,
    #[serde(default)]
    pub steps: Vec<MacroStep>,
    #[serde(default)]
    pub settings: AppSettings,
    #[serde(default)]
    pub pending_codes: Vec<WaybillItem>,
    #[serde(default)]
    pub completed_codes: Vec<WaybillItem>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RecordedClickEvent {
    pub kind: StepKind,
    pub x: i32,
    pub y: i32,
    pub delay_ms: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExecutionProgressEvent {
    pub current_index: usize,
    pub total: usize,
    pub current_step: usize,
    pub total_steps: usize,
    pub current_code: Option<String>,
    pub status: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CodeCompletedEvent {
    pub id: String,
    pub code: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExecutionFinishedEvent {
    pub reason: String,
    pub processed_count: usize,
    pub message: String,
}
