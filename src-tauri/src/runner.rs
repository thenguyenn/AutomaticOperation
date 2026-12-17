use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::thread;

use tauri::{AppHandle, Emitter};

use crate::models::{
    AppSettings, CodeCompletedEvent, ExecutionFinishedEvent, ExecutionProgressEvent, MacroStep,
    StepKind, WaybillItem,
};
use crate::win32_input::{interruptible_sleep, paste_code_sequence, perform_click};

pub struct ExecutionRunner {
    pub is_running: Arc<AtomicBool>,
    pub stop_flag: Arc<AtomicBool>,
}

impl ExecutionRunner {
    pub fn new(stop_flag: Arc<AtomicBool>) -> Self {
        Self {
            is_running: Arc::new(AtomicBool::new(false)),
            stop_flag,
        }
    }

    pub fn stop(&self) {
        self.stop_flag.store(true, Ordering::SeqCst);
    }

    pub fn start_click_only(
        &self,
        app: AppHandle,
        steps: Vec<MacroStep>,
        settings: AppSettings,
    ) -> Result<(), String> {
        if steps.is_empty() {
            return Err("Chưa có thao tác chuột nào được ghi. Hãy nhấn Ghi trước.".to_string());
        }
        if self
            .is_running
            .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
            .is_err()
        {
            return Err("Chương trình đang chạy.".to_string());
        }

        self.stop_flag.store(false, Ordering::SeqCst);
        let is_running = self.is_running.clone();
        let stop_flag = self.stop_flag.clone();

        thread::spawn(move || {
            let mut completed_loops: usize = 0;

            // Optional countdown
            for sec in (1..=settings.countdown_sec).rev() {
                if stop_flag.load(Ordering::SeqCst) {
                    break;
                }
                let _ = app.emit(
                    "execution-progress",
                    ExecutionProgressEvent {
                        current_index: 0,
                        total: settings.loop_count as usize,
                        current_step: 0,
                        total_steps: steps.len(),
                        current_code: None,
                        status: format!("Bắt đầu sau {} giây...", sec),
                    },
                );
                if !interruptible_sleep(1000, &stop_flag) {
                    break;
                }
            }

            let infinite = settings.loop_count == 0;
            let total_loops = settings.loop_count as usize;
            let mut loop_idx: usize = 0;

            while !stop_flag.load(Ordering::SeqCst) {
                if !infinite && loop_idx >= total_loops {
                    break;
                }
                loop_idx += 1;

                for (step_idx, step) in steps.iter().enumerate() {
                    if stop_flag.load(Ordering::SeqCst) {
                        break;
                    }

                    let _ = app.emit(
                        "execution-progress",
                        ExecutionProgressEvent {
                            current_index: loop_idx,
                            total: total_loops,
                            current_step: step_idx + 1,
                            total_steps: steps.len(),
                            current_code: None,
                            status: if infinite {
                                format!(
                                    "Vòng #{} — Bước {}/{}: ({}, {})",
                                    loop_idx,
                                    step_idx + 1,
                                    steps.len(),
                                    step.x,
                                    step.y
                                )
                            } else {
                                format!(
                                    "Vòng {}/{} — Bước {}/{}: ({}, {})",
                                    loop_idx,
                                    total_loops,
                                    step_idx + 1,
                                    steps.len(),
                                    step.x,
                                    step.y
                                )
                            },
                        },
                    );

                    match step.kind {
                        StepKind::LeftClick => perform_click(step.x, step.y, false, false),
                        StepKind::RightClick => perform_click(step.x, step.y, true, false),
                        StepKind::DoubleClick => perform_click(step.x, step.y, false, true),
                        StepKind::PasteCode => {}
                    }

                    let wait_ms = if settings.use_recorded_delay {
                        step.delay_ms
                    } else {
                        settings.default_delay_ms
                    };

                    if !interruptible_sleep(wait_ms, &stop_flag) {
                        break;
                    }
                }

                if !stop_flag.load(Ordering::SeqCst) {
                    completed_loops += 1;
                }
            }

            let stopped = stop_flag.load(Ordering::SeqCst);
            is_running.store(false, Ordering::SeqCst);
            stop_flag.store(false, Ordering::SeqCst);

            let _ = app.emit(
                "execution-finished",
                ExecutionFinishedEvent {
                    reason: if stopped { "stopped" } else { "completed" }.to_string(),
                    processed_count: completed_loops,
                    message: if stopped {
                        format!("Đã dừng sau {} vòng click.", completed_loops)
                    } else {
                        format!("Hoàn thành {} vòng click!", completed_loops)
                    },
                },
            );
        });

        Ok(())
    }

    pub fn start_paste_codes(
        &self,
        app: AppHandle,
        steps: Vec<MacroStep>,
        codes: Vec<WaybillItem>,
        settings: AppSettings,
        single_only: bool,
    ) -> Result<(), String> {
        if codes.is_empty() {
            return Err("Bảng nhập mã vận đơn đang trống. Hãy dán mã vào bảng trước.".to_string());
        }
        if steps.is_empty() {
            return Err(
                "Chưa có thao tác chuột nào được ghi. Hãy nhấn Ghi để chọn vị trí dán mã."
                    .to_string(),
            );
        }
        if self
            .is_running
            .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
            .is_err()
        {
            return Err("Chương trình đang chạy.".to_string());
        }

        self.stop_flag.store(false, Ordering::SeqCst);
        let is_running = self.is_running.clone();
        let stop_flag = self.stop_flag.clone();

        thread::spawn(move || {
            let queue: Vec<WaybillItem> = if single_only {
                codes.into_iter().take(1).collect()
            } else {
                codes
            };
            let total = queue.len();

            // Check if user explicitly marked any step for pasting; otherwise default to pasting after step 1!
            let has_explicit_paste = steps
                .iter()
                .any(|s| s.kind == StepKind::PasteCode || s.paste_after);

            for sec in (1..=settings.countdown_sec).rev() {
                if stop_flag.load(Ordering::SeqCst) {
                    break;
                }
                let _ = app.emit(
                    "execution-progress",
                    ExecutionProgressEvent {
                        current_index: 0,
                        total,
                        current_step: 0,
                        total_steps: steps.len(),
                        current_code: queue.first().map(|c| c.code.clone()),
                        status: format!("Chuẩn bị dán {} mã sau {} giây...", total, sec),
                    },
                );
                if !interruptible_sleep(1000, &stop_flag) {
                    break;
                }
            }

            let mut processed_count: usize = 0;
            let mut error_msg: Option<String> = None;

            for (idx, item) in queue.iter().enumerate() {
                if stop_flag.load(Ordering::SeqCst) {
                    break;
                }

                let mut cycle_ok = true;

                for (step_idx, step) in steps.iter().enumerate() {
                    if stop_flag.load(Ordering::SeqCst) {
                        cycle_ok = false;
                        break;
                    }

                    let _ = app.emit(
                        "execution-progress",
                        ExecutionProgressEvent {
                            current_index: idx + 1,
                            total,
                            current_step: step_idx + 1,
                            total_steps: steps.len(),
                            current_code: Some(item.code.clone()),
                            status: format!(
                                "Mã {}/{}: {} — Bước {}/{}",
                                idx + 1,
                                total,
                                item.code,
                                step_idx + 1,
                                steps.len()
                            ),
                        },
                    );

                    match step.kind {
                        StepKind::LeftClick => perform_click(step.x, step.y, false, false),
                        StepKind::RightClick => perform_click(step.x, step.y, true, false),
                        StepKind::DoubleClick => perform_click(step.x, step.y, false, true),
                        StepKind::PasteCode => {
                            if let Err(err) = paste_code_sequence(
                                &item.code,
                                settings.clear_before_paste,
                                settings.press_enter_after_paste,
                                &stop_flag,
                            ) {
                                error_msg = Some(err);
                                cycle_ok = false;
                                break;
                            }
                        }
                    }

                    let should_paste_here = match step.kind {
                        StepKind::PasteCode => false,
                        _ => step.paste_after || (!has_explicit_paste && step_idx == 0),
                    };

                    if should_paste_here {
                        if !interruptible_sleep(100, &stop_flag) {
                            cycle_ok = false;
                            break;
                        }
                        if let Err(err) = paste_code_sequence(
                            &item.code,
                            settings.clear_before_paste,
                            settings.press_enter_after_paste,
                            &stop_flag,
                        ) {
                            error_msg = Some(err);
                            cycle_ok = false;
                            break;
                        }
                    }

                    let wait_ms = if settings.use_recorded_delay {
                        step.delay_ms
                    } else {
                        settings.default_delay_ms
                    };

                    if !interruptible_sleep(wait_ms, &stop_flag) {
                        cycle_ok = false;
                        break;
                    }
                }

                if error_msg.is_some() {
                    break;
                }

                if cycle_ok && !stop_flag.load(Ordering::SeqCst) {
                    processed_count += 1;
                    let _ = app.emit(
                        "code-completed",
                        CodeCompletedEvent {
                            id: item.id.clone(),
                            code: item.code.clone(),
                        },
                    );
                }
            }

            let stopped = stop_flag.load(Ordering::SeqCst);
            is_running.store(false, Ordering::SeqCst);
            stop_flag.store(false, Ordering::SeqCst);

            let (reason, message) = if let Some(err) = error_msg {
                ("error".to_string(), format!("Lỗi khi dán mã: {}", err))
            } else if stopped {
                (
                    "stopped".to_string(),
                    format!("Đã dừng — Hoàn thành {}/{} mã.", processed_count, total),
                )
            } else {
                (
                    "completed".to_string(),
                    format!("Đã dán xong {}/{} mã vận đơn!", processed_count, total),
                )
            };

            let _ = app.emit(
                "execution-finished",
                ExecutionFinishedEvent {
                    reason,
                    processed_count,
                    message,
                },
            );
        });

        Ok(())
    }
}
