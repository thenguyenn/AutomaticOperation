import "./styles.css";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import {
  DEFAULT_SETTINGS,
  type AppMode,
  type AppSettings,
  type CodeCompletedEvent,
  type ExecutionFinishedEvent,
  type ExecutionProgressEvent,
  type MacroStep,
  type PersistedState,
  type RecordedClickEvent,
  type StepKind,
  type WaybillItem,
} from "./types";

// Inline Lucide SVG icon helper (UI/UX Pro Max: crisp SVG icons, zero emoji icons)
function icon(name: string, cls = "w-4 h-4"): string {
  const attrs = `class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"`;
  const paths: Record<string, string> = {
    mouse: `<path d="M4 4l7.07 17 2.51-7.39L21 11.07z"/><path d="M13 13l6 6"/>`,
    paste: `<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M9 14l2 2 4-4"/>`,
    clipboard: `<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>`,
    circleDot: `<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.5" fill="currentColor"/>`,
    square: `<rect width="14" height="14" x="5" y="5" rx="2" fill="currentColor"/>`,
    play: `<polygon points="6 4 20 12 6 20 6 4" fill="currentColor"/>`,
    settings: `<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>`,
    reverse: `<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/>`,
    trash: `<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>`,
    eye: `<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>`,
    eyeOff: `<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/>`,
    pin: `<line x1="12" x2="12" y1="17" y2="22"/><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"/>`,
    sun: `<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>`,
    moon: `<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>`,
    plus: `<path d="M5 12h14"/><path d="M12 5v14"/>`,
    x: `<path d="M18 6 6 18"/><path d="m6 6 12 12"/>`,
    check: `<path d="M20 6 9 17l-5-5"/>`,
    arrowUp: `<path d="m18 15-6-6-6 6"/>`,
    arrowDown: `<path d="m6 9 6 6 6-6"/>`,
    keyboard: `<rect width="20" height="16" x="2" y="4" rx="2"/><path d="M6 8h.001"/><path d="M10 8h.001"/><path d="M14 8h.001"/><path d="M18 8h.001"/><path d="M8 12h.001"/><path d="M12 12h.001"/><path d="M16 12h.001"/><path d="M7 16h10"/>`,
    package: `<path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>`,
    checkCircle: `<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="m9 11 3 3L22 4"/>`,
    crosshair: `<circle cx="12" cy="12" r="10"/><line x1="22" x2="18" y1="12" y2="12"/><line x1="6" x2="2" y1="12" y2="12"/><line x1="12" x2="12" y1="6" y2="2"/><line x1="12" x2="12" y1="22" y2="18"/>`,
    rotateCcw: `<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>`,
  };
  return `<svg ${attrs}>${paths[name] ?? ""}</svg>`;
}

function uid(): string {
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function nowTime(): string {
  const d = new Date();
  return d.toTimeString().slice(0, 8);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatKeyEventToHotkey(e: KeyboardEvent): string | null {
  const ignore = new Set(["Control", "Shift", "Alt", "Meta"]);
  if (ignore.has(e.key)) return null;

  const parts: string[] = [];
  if (e.ctrlKey) parts.push("CTRL");
  if (e.altKey) parts.push("ALT");
  if (e.shiftKey) parts.push("SHIFT");

  let key = e.key.toUpperCase();
  if (key === " ") key = "SPACE";
  else if (key === "ESCAPE") key = "ESC";
  else if (key === "ARROWUP") key = "UP";
  else if (key === "ARROWDOWN") key = "DOWN";
  else if (key === "ARROWLEFT") key = "LEFT";
  else if (key === "ARROWRIGHT") key = "RIGHT";
  else if (e.code.startsWith("Numpad") && e.code.length === 7) {
    key = e.code.toUpperCase();
  }

  parts.push(key);
  return parts.join("+");
}

function parseCodesFromRaw(raw: string): string[] {
  return raw
    .split(/[\r\n,;\t]+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

interface ToastItem {
  id: string;
  kind: "success" | "info" | "warn" | "error";
  text: string;
}

class AutoClickApp {
  private mode: AppMode = "click_only";
  private steps: MacroStep[] = [];
  private settings: AppSettings = { ...DEFAULT_SETTINGS };
  private pendingCodes: WaybillItem[] = [];
  private completedCodes: WaybillItem[] = [];

  private showWaybillPanel = false;
  private spotlightWaybill = false;
  private isRecording = false;
  private isRunning = false;
  private showSettingsModal = false;
  private capturingField: "startHotkey" | "stopHotkey" | "recordHotkey" | null = null;

  private statusText = "Sẵn sàng";
  private progressPercent = 0;
  private activeStepIndex = -1;
  private cursorPos: [number, number] = [0, 0];
  private cursorTimer: number | null = null;
  private saveTimer: number | null = null;
  private toasts: ToastItem[] = [];
  private draftPasteText = "";

  async init() {
    await this.loadPersisted();
    this.applyTheme();
    this.setupTauriListeners();
    this.render();
    this.startCursorPolling();
  }

  private async loadPersisted() {
    try {
      const saved = await invoke<PersistedState>("load_state");
      this.mode = saved.mode ?? "click_only";
      this.steps = saved.steps ?? [];
      this.settings = { ...DEFAULT_SETTINGS, ...(saved.settings ?? {}) };
      this.pendingCodes = saved.pendingCodes ?? [];
      this.completedCodes = saved.completedCodes ?? [];
      this.showWaybillPanel = this.mode === "paste_code";
      if (this.settings.alwaysOnTop) {
        await invoke("set_always_on_top", { enabled: true }).catch(() => {});
      }
    } catch {
      this.showWaybillPanel = false;
    }
  }

  private scheduleSave() {
    if (this.saveTimer !== null) {
      window.clearTimeout(this.saveTimer);
    }
    this.saveTimer = window.setTimeout(() => {
      const payload: PersistedState = {
        mode: this.mode,
        steps: this.steps,
        settings: this.settings,
        pendingCodes: this.pendingCodes,
        completedCodes: this.completedCodes,
      };
      invoke("save_state", { payload }).catch((err) => {
        console.error("save_state failed:", err);
      });
    }, 220);
  }

  private applyTheme() {
    const html = document.documentElement;
    if (this.settings.theme === "dark") {
      html.classList.add("dark");
    } else {
      html.classList.remove("dark");
    }
  }

  private addToast(kind: ToastItem["kind"], text: string) {
    const id = uid();
    this.toasts = [...this.toasts.slice(-2), { id, kind, text }];
    this.renderToasts();
    window.setTimeout(() => {
      this.toasts = this.toasts.filter((t) => t.id !== id);
      this.renderToasts();
    }, 3200);
  }

  private startCursorPolling() {
    if (this.cursorTimer !== null) return;
    this.cursorTimer = window.setInterval(async () => {
      if (!this.isRecording) return;
      try {
        const pos = await invoke<[number, number]>("get_cursor_position");
        this.cursorPos = pos;
        const el = document.getElementById("cursor-coords");
        if (el) {
          el.textContent = `(${pos[0]}, ${pos[1]})`;
        }
      } catch {
        // ignore outside Tauri
      }
    }, 100);
  }

  private setupTauriListeners() {
    listen<RecordedClickEvent>("mouse-recorded", (event) => {
      if (!this.isRecording) return;
      const p = event.payload;
      const isFirstClick = this.steps.length === 0;
      const newStep: MacroStep = {
        id: uid(),
        kind: p.kind,
        x: p.x,
        y: p.y,
        delayMs: p.delayMs,
        pasteAfter: this.mode === "paste_code" && isFirstClick,
        label:
          p.kind === "right_click"
            ? "Click phải"
            : p.kind === "double_click"
            ? "Double Click"
            : "Click trái",
      };
      this.steps.push(newStep);
      this.statusText = `Đã ghi bước #${this.steps.length} tại (${p.x}, ${p.y})`;
      this.scheduleSave();
      this.render();
    });

    listen<ExecutionProgressEvent>("execution-progress", (event) => {
      const p = event.payload;
      this.statusText = p.status;
      this.activeStepIndex = p.currentStep - 1;
      if (p.total > 0) {
        this.progressPercent = Math.min(100, Math.round((p.currentIndex / p.total) * 100));
      } else {
        this.progressPercent = 100;
      }
      this.updateLiveStatusUI();
    });

    listen<CodeCompletedEvent>("code-completed", (event) => {
      const { id, code } = event.payload;
      const idx = this.pendingCodes.findIndex((c) => c.id === id);
      if (idx !== -1) {
        const [removed] = this.pendingCodes.splice(idx, 1);
        this.completedCodes.push({
          ...removed,
          completedAt: nowTime(),
        });
      } else {
        this.completedCodes.push({
          id,
          code,
          completedAt: nowTime(),
        });
      }
      this.scheduleSave();
      this.render();
    });

    listen<ExecutionFinishedEvent>("execution-finished", (event) => {
      const p = event.payload;
      this.isRunning = false;
      this.activeStepIndex = -1;
      this.progressPercent = p.reason === "completed" ? 100 : 0;
      this.statusText = p.message;
      this.addToast(
        p.reason === "error" ? "error" : p.reason === "stopped" ? "warn" : "success",
        p.message
      );
      this.render();
    });

    listen("hotkey-start", () => {
      if (this.showSettingsModal || this.isRunning) return;
      if (this.mode === "paste_code") {
        this.runPasteCodes(this.settings.pasteSingleMode);
      } else {
        this.runClickOnly();
      }
    });

    listen("hotkey-stop", () => {
      if (this.isRecording) {
        this.stopRecording(true);
      }
      if (this.isRunning) {
        this.stopAll(true);
      }
    });

    listen("hotkey-record", () => {
      if (this.showSettingsModal || this.isRunning) return;
      if (this.isRecording) {
        this.stopRecording(false);
      } else {
        this.startRecording();
      }
    });
  }

  private updateLiveStatusUI() {
    const statusEl = document.getElementById("status-bar-text");
    if (statusEl) statusEl.textContent = this.statusText;
    const barEl = document.getElementById("progress-bar-fill");
    if (barEl) barEl.style.width = `${this.progressPercent}%`;

    document.querySelectorAll<HTMLElement>("[data-step-row]").forEach((row) => {
      const idx = Number(row.dataset.stepRow);
      if (idx === this.activeStepIndex && this.isRunning) {
        row.classList.add("ring-1", "ring-emerald-500/70", "bg-emerald-500/10");
      } else {
        row.classList.remove("ring-1", "ring-emerald-500/70", "bg-emerald-500/10");
      }
    });
  }

  // --- Core Actions ---

  private setMode(next: AppMode) {
    if (this.isRunning) {
      this.addToast("warn", "Hãy dừng chương trình trước khi chuyển chế độ.");
      return;
    }
    this.mode = next;
    if (next === "paste_code") {
      // Per requirement: selecting "Dán mã" pops open the waybill input table + Paste button
      this.showWaybillPanel = true;
      this.spotlightWaybill = true;
      this.statusText = "Chế độ Dán mã — Đã mở bảng nhập mã vận đơn và nút Dán mã";
      this.scheduleSave();
      this.render();
      window.setTimeout(() => {
        const input = document.getElementById("waybill-quick-input") as HTMLTextAreaElement | null;
        if (input) input.focus();
      }, 60);
      window.setTimeout(() => {
        this.spotlightWaybill = false;
        const panel = document.getElementById("waybill-panel");
        if (panel) panel.classList.remove("spotlight-flash");
      }, 700);
    } else {
      this.statusText = "Chế độ Chỉ Click";
      this.scheduleSave();
      this.render();
    }
  }

  private toggleWaybillPanel() {
    this.showWaybillPanel = !this.showWaybillPanel;
    this.render();
    if (this.showWaybillPanel) {
      window.setTimeout(() => {
        const input = document.getElementById("waybill-quick-input") as HTMLTextAreaElement | null;
        if (input) input.focus();
      }, 40);
    }
  }

  private appendWaybillCodes(raw: string, showFeedback = true) {
    const codes = parseCodesFromRaw(raw);
    if (codes.length === 0) return;
    const newItems: WaybillItem[] = codes.map((code) => ({
      id: uid(),
      code,
      completedAt: null,
    }));
    this.pendingCodes.push(...newItems);
    this.draftPasteText = "";
    this.scheduleSave();
    if (showFeedback) {
      this.addToast("success", `Đã thêm ${newItems.length} mã vận đơn (tự động xuống dòng).`);
    }
    this.render();
    window.setTimeout(() => {
      const input = document.getElementById("waybill-quick-input") as HTMLTextAreaElement | null;
      if (input) input.focus();
    }, 30);
  }

  private async pasteFromClipboardToTable() {
    try {
      const text = await invoke<string>("read_clipboard");
      if (!text || !text.trim()) {
        this.addToast("warn", "Clipboard hiện đang trống.");
        return;
      }
      this.appendWaybillCodes(text, true);
    } catch {
      try {
        const text = await navigator.clipboard.readText();
        this.appendWaybillCodes(text, true);
      } catch {
        this.addToast("error", "Không thể đọc Clipboard.");
      }
    }
  }

  private removePendingCode(id: string) {
    this.pendingCodes = this.pendingCodes.filter((item) => item.id !== id);
    this.scheduleSave();
    this.render();
  }

  private clearPendingCodes() {
    if (this.pendingCodes.length === 0) return;
    this.pendingCodes = [];
    this.scheduleSave();
    this.addToast("info", "Đã xóa toàn bộ bảng nhập mã.");
    this.render();
  }

  // Reverse ALL completed codes back to input table
  private reverseAllCompleted() {
    if (this.completedCodes.length === 0) {
      this.addToast("info", "Bảng đã thực hiện đang trống.");
      return;
    }
    const count = this.completedCodes.length;
    const restored: WaybillItem[] = this.completedCodes.map((item) => ({
      id: item.id,
      code: item.code,
      completedAt: null,
    }));
    // Push back to front of input queue preserving order
    this.pendingCodes = [...restored, ...this.pendingCodes];
    this.completedCodes = [];
    this.scheduleSave();
    this.addToast("success", `Đã Reverse ${count} mã quay lại bảng nhập!`);
    this.render();
  }

  // Reverse a single completed code back to input table
  private reverseSingleCompleted(id: string) {
    const idx = this.completedCodes.findIndex((c) => c.id === id);
    if (idx === -1) return;
    const [item] = this.completedCodes.splice(idx, 1);
    this.pendingCodes.unshift({
      id: item.id,
      code: item.code,
      completedAt: null,
    });
    this.scheduleSave();
    this.addToast("info", `Đã đẩy ngược mã "${item.code}" về bảng nhập.`);
    this.render();
  }

  private clearCompletedCodes() {
    if (this.completedCodes.length === 0) return;
    this.completedCodes = [];
    this.scheduleSave();
    this.addToast("info", "Đã xóa lịch sử bảng đã thực hiện.");
    this.render();
  }

  // --- Recording ---

  private async startRecording() {
    if (this.isRunning) {
      this.addToast("warn", "Hãy dừng thực thi trước khi ghi thao tác chuột.");
      return;
    }
    try {
      await invoke("start_recording");
      this.isRecording = true;
      this.statusText = `Đang ghi thao tác chuột... Click ra ngoài cửa sổ app để lưu (${this.settings.stopHotkey} hoặc bấm Dừng ghi để kết thúc)`;
      this.addToast("info", "Đang ghi chuột! Click các vị trí cần thao tác trên màn hình.");
      this.render();
    } catch (err) {
      this.addToast("error", String(err));
    }
  }

  private async stopRecording(silent = false) {
    try {
      await invoke("stop_recording");
    } catch {
      // ignore
    }
    if (this.isRecording) {
      this.isRecording = false;
      this.statusText = `Đã dừng ghi — Tổng ${this.steps.length} thao tác đã lưu.`;
      if (!silent) {
        this.addToast("success", `Đã dừng ghi (${this.steps.length} thao tác).`);
      }
      this.render();
    }
  }

  private addExplicitPasteStep() {
    const step: MacroStep = {
      id: uid(),
      kind: "paste_code",
      x: 0,
      y: 0,
      delayMs: this.settings.defaultDelayMs,
      pasteAfter: false,
      label: "Dán mã vận đơn (Ctrl+V)",
    };
    this.steps.push(step);
    this.scheduleSave();
    this.addToast("success", `Đã chèn bước #${this.steps.length}: Dán mã vận đơn.`);
    this.render();
  }

  private toggleStepPasteAfter(id: string) {
    const step = this.steps.find((s) => s.id === id);
    if (!step || step.kind === "paste_code") return;
    step.pasteAfter = !step.pasteAfter;
    this.scheduleSave();
    this.render();
  }

  private changeStepKind(id: string, kind: StepKind) {
    const step = this.steps.find((s) => s.id === id);
    if (!step) return;
    step.kind = kind;
    step.label =
      kind === "left_click"
        ? "Click trái"
        : kind === "right_click"
        ? "Click phải"
        : kind === "double_click"
        ? "Double Click"
        : "Dán mã vận đơn (Ctrl+V)";
    if (kind === "paste_code") step.pasteAfter = false;
    this.scheduleSave();
    this.render();
  }

  private updateStepDelay(id: string, delayMs: number) {
    const step = this.steps.find((s) => s.id === id);
    if (!step) return;
    step.delayMs = Math.max(0, Math.min(60000, Number.isFinite(delayMs) ? delayMs : 300));
    this.scheduleSave();
  }

  private moveStep(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= this.steps.length) return;
    const [item] = this.steps.splice(index, 1);
    this.steps.splice(target, 0, item);
    this.scheduleSave();
    this.render();
  }

  private deleteStep(id: string) {
    this.steps = this.steps.filter((s) => s.id !== id);
    this.scheduleSave();
    this.render();
  }

  private clearSteps() {
    if (this.steps.length === 0) return;
    this.steps = [];
    this.scheduleSave();
    this.addToast("info", "Đã xóa toàn bộ danh sách thao tác.");
    this.render();
  }

  // --- Execution ---

  private async runClickOnly() {
    if (this.isRunning) return;
    if (this.isRecording) await this.stopRecording(true);
    if (this.steps.length === 0) {
      this.addToast("warn", "Chưa có thao tác chuột nào. Hãy nhấn nút Ghi trước.");
      return;
    }
    try {
      this.isRunning = true;
      this.progressPercent = 0;
      this.statusText = "Đang khởi chạy chế độ Chỉ Click...";
      this.render();
      await invoke("start_click_only", {
        steps: this.steps,
        settings: this.settings,
      });
    } catch (err) {
      this.isRunning = false;
      this.addToast("error", String(err));
      this.render();
    }
  }

  private async runPasteCodes(singleOnly = false) {
    if (this.isRunning) return;
    // If user clicks "Dán mã" WHILE recording, insert an explicit PasteCode step cleanly!
    if (this.isRecording) {
      this.addExplicitPasteStep();
      return;
    }
    if (this.pendingCodes.length === 0) {
      this.showWaybillPanel = true;
      this.spotlightWaybill = true;
      this.addToast("warn", "Bảng nhập mã vận đơn đang trống. Hãy dán mã vào bảng trước.");
      this.render();
      window.setTimeout(() => {
        const input = document.getElementById("waybill-quick-input") as HTMLTextAreaElement | null;
        if (input) input.focus();
      }, 50);
      return;
    }
    if (this.steps.length === 0) {
      this.addToast("warn", "Chưa có vị trí chuột nào được ghi. Hãy nhấn nút Ghi trước.");
      return;
    }
    try {
      this.isRunning = true;
      this.progressPercent = 0;
      this.statusText = singleOnly
        ? `Đang dán 1 mã: ${this.pendingCodes[0].code}...`
        : `Đang thực hiện dán ${this.pendingCodes.length} mã vận đơn...`;
      this.render();
      await invoke("start_paste_codes", {
        steps: this.steps,
        codes: this.pendingCodes,
        settings: this.settings,
        singleOnly,
      });
    } catch (err) {
      this.isRunning = false;
      this.addToast("error", String(err));
      this.render();
    }
  }

  private async stopAll(fromHotkey = false) {
    try {
      await invoke("stop_execution");
    } catch {
      // ignore
    }
    if (this.isRecording) {
      this.isRecording = false;
    }
    if (this.isRunning) {
      this.statusText = fromHotkey
        ? `Đang dừng bởi phím tắt (${this.settings.stopHotkey})...`
        : "Đang dừng chương trình...";
      this.render();
    }
  }

  // --- Settings & Theme ---

  private async toggleAlwaysOnTop() {
    this.settings.alwaysOnTop = !this.settings.alwaysOnTop;
    try {
      await invoke("set_always_on_top", { enabled: this.settings.alwaysOnTop });
    } catch {
      // ignore
    }
    this.scheduleSave();
    this.addToast(
      "info",
      this.settings.alwaysOnTop ? "Đã bật Luôn nổi trên cùng." : "Đã tắt Luôn nổi trên cùng."
    );
    this.render();
  }

  private toggleTheme() {
    this.settings.theme = this.settings.theme === "dark" ? "light" : "dark";
    this.applyTheme();
    this.scheduleSave();
    this.render();
  }

  private openSettings() {
    this.showSettingsModal = true;
    this.capturingField = null;
    this.render();
  }

  private async closeSettings() {
    this.showSettingsModal = false;
    await this.stopHotkeyCapture();
    await invoke("update_hotkeys", {
      startHotkey: this.settings.startHotkey,
      stopHotkey: this.settings.stopHotkey,
      recordHotkey: this.settings.recordHotkey,
    }).catch(() => {});
    this.scheduleSave();
    this.render();
  }

  private async startHotkeyCapture(field: "startHotkey" | "stopHotkey" | "recordHotkey") {
    this.capturingField = field;
    await invoke("set_hotkey_capture_mode", { capturing: true }).catch(() => {});
    this.render();
  }

  private async stopHotkeyCapture() {
    if (this.capturingField !== null) {
      this.capturingField = null;
      await invoke("set_hotkey_capture_mode", { capturing: false }).catch(() => {});
    }
  }

  private handleGlobalKeydown = async (e: KeyboardEvent) => {
    if (!this.showSettingsModal || !this.capturingField) return;
    e.preventDefault();
    e.stopPropagation();

    const combo = formatKeyEventToHotkey(e);
    if (!combo) return;

    this.settings[this.capturingField] = combo;
    await this.stopHotkeyCapture();
    await invoke("update_hotkeys", {
      startHotkey: this.settings.startHotkey,
      stopHotkey: this.settings.stopHotkey,
      recordHotkey: this.settings.recordHotkey,
    }).catch(() => {});
    this.scheduleSave();
    this.addToast("success", `Đã gán phím tắt: ${combo}`);
    this.render();
  };

  // --- Render ---

  private renderToasts() {
    const container = document.getElementById("toast-container");
    if (!container) return;
    container.innerHTML = this.toasts
      .map((t) => {
        const colors: Record<ToastItem["kind"], string> = {
          success: "border-emerald-500/50 bg-emerald-950/90 text-emerald-100",
          info: "border-sky-500/50 bg-slate-900/95 text-sky-100",
          warn: "border-amber-500/50 bg-amber-950/90 text-amber-100",
          error: "border-rose-500/50 bg-rose-950/90 text-rose-100",
        };
        return `
          <div class="flex items-center gap-2 px-3.5 py-2.5 rounded-lg border text-xs font-medium shadow-xl backdrop-blur-md ${colors[t.kind]}">
            <span>${escapeHtml(t.text)}</span>
          </div>
        `;
      })
      .join("");
  }

  private render() {
    const root = document.getElementById("app");
    if (!root) return;

    const hasExplicitPaste = this.steps.some(
      (s) => s.kind === "paste_code" || s.pasteAfter
    );

    root.innerHTML = `
      <div class="h-full flex flex-col overflow-hidden" style="background: var(--bg-canvas); color: var(--text-primary);">
        <!-- TOP HEADER BAR -->
        <header class="shrink-0 px-4 pt-3 pb-2">
          <div class="surface-card rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <!-- Brand -->
            <div class="flex items-center gap-3">
              <div class="w-9 h-9 rounded-lg flex items-center justify-center border border-emerald-500/40" style="background: var(--accent-cta-soft); color: var(--accent-cta);">
                ${icon("mouse", "w-5 h-5")}
              </div>
              <div>
                <div class="flex items-center gap-2">
                  <h1 class="font-mono-code text-sm font-bold tracking-tight leading-none">AutoClick Pro</h1>
                  <span class="font-mono-code text-[10px] font-semibold px-1.5 py-0.5 rounded border border-emerald-500/35" style="background: var(--accent-cta-soft); color: var(--accent-cta);">RUST</span>
                </div>
                <p class="text-[11px] mt-0.5" style="color: var(--text-muted);">Ghi thao tác chuột &amp; tự động dán mã vận đơn</p>
              </div>
            </div>

            <!-- Mode Switcher: Chỉ Click vs Dán mã -->
            <div class="flex items-center p-1 rounded-lg border" style="background: var(--bg-elevated); border-color: var(--border-subtle);" role="tablist" aria-label="Chế độ hoạt động">
              <button
                id="mode-click-only"
                role="tab"
                aria-selected="${this.mode === "click_only"}"
                class="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors duration-200 ${
                  this.mode === "click_only"
                    ? "bg-emerald-500 text-slate-950 shadow-sm"
                    : "hover:opacity-90"
                }"
                style="${this.mode === "click_only" ? "" : "color: var(--text-secondary);"}"
              >
                ${icon("mouse", "w-3.5 h-3.5")}
                <span>Chỉ Click</span>
              </button>
              <button
                id="mode-paste-code"
                role="tab"
                aria-selected="${this.mode === "paste_code"}"
                class="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors duration-200 ${
                  this.mode === "paste_code"
                    ? "bg-sky-400 text-slate-950 shadow-sm"
                    : "hover:opacity-90"
                }"
                style="${this.mode === "paste_code" ? "" : "color: var(--text-secondary);"}"
              >
                ${icon("paste", "w-3.5 h-3.5")}
                <span>Dán mã</span>
              </button>
            </div>

            <!-- Right Utilities -->
            <div class="flex items-center gap-2">
              <button
                id="btn-toggle-waybill"
                class="btn btn-ghost text-xs py-1.5 px-2.5"
                title="Ẩn hoặc hiện bảng mã vận đơn"
              >
                ${icon(this.showWaybillPanel ? "eyeOff" : "eye", "w-3.5 h-3.5")}
                <span>${this.showWaybillPanel ? "Ẩn bảng mã" : "Hiện bảng mã"}</span>
                <span class="font-mono-code text-[11px] px-1.5 py-0.2 rounded-full" style="background: var(--accent-paste-soft); color: var(--accent-paste);">${this.pendingCodes.length}</span>
              </button>

              <button
                id="btn-pin-top"
                class="btn-icon ${this.settings.alwaysOnTop ? "!border-emerald-500/60 !text-emerald-400" : ""}"
                title="${this.settings.alwaysOnTop ? "Đang ghim luôn nổi trên cùng" : "Ghim cửa sổ luôn nổi trên cùng"}"
                aria-label="Luôn nổi trên cùng"
              >
                ${icon("pin", "w-4 h-4")}
              </button>

              <button
                id="btn-theme"
                class="btn-icon"
                title="Chuyển giao diện Sáng / Tối"
                aria-label="Chuyển giao diện"
              >
                ${icon(this.settings.theme === "dark" ? "sun" : "moon", "w-4 h-4")}
              </button>

              <button
                id="btn-open-settings"
                class="btn btn-ghost text-xs py-1.5 px-2.5"
                title="Cài đặt phím tắt và tùy chọn"
              >
                ${icon("settings", "w-4 h-4")}
                <span>Cài đặt</span>
              </button>
            </div>
          </div>
        </header>

        <!-- PRIMARY CONTROL ACTION BAR -->
        <section class="shrink-0 px-4 pb-2.5">
          <div class="surface-card rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <!-- Left: Record & Stop Record -->
            <div class="flex flex-wrap items-center gap-2">
              <button
                id="btn-record"
                class="btn ${this.isRecording ? "btn-danger" : "btn-ghost"}"
                ${this.isRunning || this.isRecording ? "disabled" : ""}
              >
                ${
                  this.isRecording
                    ? `<span class="w-2.5 h-2.5 rounded-full bg-white rec-dot"></span><span>Đang ghi chuột...</span>`
                    : `${icon("circleDot", "w-4 h-4 text-rose-500")}<span>Ghi</span><span class="kbd-pill kbd-pill-subtle">${escapeHtml(this.settings.recordHotkey)}</span>`
                }
              </button>

              <button
                id="btn-stop-record"
                class="btn ${this.isRecording ? "btn-danger" : "btn-ghost"}"
                ${!this.isRecording ? "disabled" : ""}
              >
                ${icon("square", "w-3.5 h-3.5")}
                <span>Dừng ghi</span>
              </button>

              ${
                this.isRecording
                  ? `<div class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono-code border border-rose-500/40" style="background: var(--accent-danger-soft); color: var(--accent-danger);">
                      ${icon("crosshair", "w-3.5 h-3.5")}
                      <span id="cursor-coords">(${this.cursorPos[0]}, ${this.cursorPos[1]})</span>
                    </div>`
                  : ""
              }
            </div>

            <!-- Right: Execution Controls based on Mode -->
            <div class="flex flex-wrap items-center gap-2.5">
              ${
                this.mode === "click_only"
                  ? `
                    <div class="flex items-center gap-2 px-2.5 py-1 rounded-lg border text-xs" style="background: var(--bg-elevated); border-color: var(--border-subtle);">
                      <label for="input-loop-count" style="color: var(--text-muted);">Số lần lặp:</label>
                      <input
                        id="input-loop-count"
                        type="number"
                        min="0"
                        max="99999"
                        value="${this.settings.loopCount}"
                        class="w-16 px-2 py-0.5 rounded font-mono-code text-xs text-center border"
                        style="background: var(--bg-surface); border-color: var(--border-subtle); color: var(--text-primary);"
                        title="Nhập 0 để lặp vô hạn cho tới khi bấm phím Dừng"
                      />
                      <span class="text-[11px]" style="color: var(--text-muted);">${this.settings.loopCount === 0 ? "(Vô hạn)" : "lần"}</span>
                    </div>

                    <button
                      id="btn-start-click"
                      class="btn btn-cta"
                      ${this.isRunning || this.isRecording ? "disabled" : ""}
                    >
                      ${icon("play", "w-3.5 h-3.5")}
                      <span>Thực thi Click</span>
                      <span class="kbd-pill">${escapeHtml(this.settings.startHotkey)}</span>
                    </button>
                  `
                  : `
                    <div class="flex items-center p-0.5 rounded-lg border text-xs" style="background: var(--bg-elevated); border-color: var(--border-subtle);" title="Chọn dán hết bảng hay mỗi lần dán 1 mã">
                      <button
                        id="btn-paste-mode-all"
                        class="px-2.5 py-1 rounded-md font-medium cursor-pointer transition-colors ${
                          !this.settings.pasteSingleMode
                            ? "bg-sky-500/20 text-sky-400"
                            : ""
                        }"
                        style="${!this.settings.pasteSingleMode ? "" : "color: var(--text-muted);"}"
                      >Dán cả bảng</button>
                      <button
                        id="btn-paste-mode-one"
                        class="px-2.5 py-1 rounded-md font-medium cursor-pointer transition-colors ${
                          this.settings.pasteSingleMode
                            ? "bg-sky-500/20 text-sky-400"
                            : ""
                        }"
                        style="${this.settings.pasteSingleMode ? "" : "color: var(--text-muted);"}"
                      >Từng mã</button>
                    </div>

                    <button
                      id="btn-paste-execute"
                      class="btn btn-paste"
                      ${this.isRunning ? "disabled" : ""}
                      title="${
                        this.isRecording
                          ? "Đang ghi: nhấn để chèn bước Dán mã vào danh sách thao tác"
                          : "Thực hiện dán mã vận đơn từ bảng sang vị trí đã ghi"
                      }"
                    >
                      ${icon("paste", "w-4 h-4")}
                      <span>${this.isRecording ? "Chèn bước Dán mã" : "Dán mã"}</span>
                      ${
                        !this.isRecording
                          ? `<span class="kbd-pill">${escapeHtml(this.settings.startHotkey)}</span>`
                          : ""
                      }
                    </button>
                  `
              }

              <button
                id="btn-stop-exec"
                class="btn btn-danger"
                ${!this.isRunning ? "disabled" : ""}
              >
                ${icon("square", "w-3.5 h-3.5")}
                <span>Dừng</span>
                <span class="kbd-pill">${escapeHtml(this.settings.stopHotkey)}</span>
              </button>
            </div>
          </div>
        </section>

        <!-- MAIN WORKSPACE BODY -->
        <main class="flex-1 min-h-0 px-4 pb-2.5 flex flex-col gap-2.5 overflow-hidden">
          <!-- COLLAPSIBLE WAYBILL TABLES (SIDE-BY-SIDE: BẢNG NHẬP & BẢNG ĐÃ THỰC HIỆN) -->
          ${
            this.showWaybillPanel
              ? `
                <section
                  id="waybill-panel"
                  class="shrink-0 grid grid-cols-1 md:grid-cols-2 gap-2.5 rounded-xl ${this.spotlightWaybill ? "spotlight-flash" : ""}"
                  style="height: 46%; min-height: 215px;"
                >
                  <!-- LEFT TABLE: BẢNG NHẬP MÃ VẬN ĐƠN -->
                  <div class="surface-card rounded-xl flex flex-col min-h-0 overflow-hidden">
                    <div class="shrink-0 px-3.5 py-2 border-b flex items-center justify-between gap-2" style="border-color: var(--border-subtle);">
                      <div class="flex items-center gap-2 min-w-0">
                        <span style="color: var(--accent-paste);">${icon("package", "w-4 h-4")}</span>
                        <h2 class="text-xs font-bold uppercase tracking-wider truncate">Bảng nhập mã vận đơn</h2>
                        <span class="font-mono-code text-[11px] font-semibold px-1.5 py-0.5 rounded-full" style="background: var(--accent-paste-soft); color: var(--accent-paste);">${this.pendingCodes.length}</span>
                      </div>
                      <div class="flex items-center gap-1.5">
                        <button id="btn-paste-clipboard" class="btn btn-ghost text-[11px] py-1 px-2" title="Dán nhanh danh sách mã từ Clipboard">
                          ${icon("clipboard", "w-3.5 h-3.5")}
                          <span>Dán Clipboard</span>
                        </button>
                        <button id="btn-clear-pending" class="btn-icon !w-7 !h-7" title="Xóa tất cả mã chờ" ${this.pendingCodes.length === 0 ? "disabled" : ""}>
                          ${icon("trash", "w-3.5 h-3.5")}
                        </button>
                      </div>
                    </div>

                    <!-- Auto-newline paste input -->
                    <div class="shrink-0 p-2 border-b" style="background: var(--bg-elevated); border-color: var(--border-subtle);">
                      <div class="flex gap-1.5">
                        <textarea
                          id="waybill-quick-input"
                          rows="1"
                          placeholder="Dán (Ctrl+V) hoặc nhập mã vận đơn — tự động xuống dòng..."
                          class="flex-1 resize-none rounded-lg px-2.5 py-1.5 text-xs font-mono-code border select-text"
                          style="background: var(--bg-surface); border-color: var(--border-subtle); color: var(--text-primary);"
                        >${escapeHtml(this.draftPasteText)}</textarea>
                        <button id="btn-add-waybill" class="btn btn-paste text-xs py-1 px-2.5" title="Thêm mã vào bảng">
                          ${icon("plus", "w-3.5 h-3.5")}
                          <span>Thêm</span>
                        </button>
                      </div>
                    </div>

                    <!-- Pending codes list -->
                    <div class="flex-1 min-h-0 overflow-y-auto">
                      ${
                        this.pendingCodes.length === 0
                          ? `
                            <div class="h-full flex flex-col items-center justify-center text-center px-4 py-6" style="color: var(--text-muted);">
                              ${icon("clipboard", "w-7 h-7 opacity-45 mb-2")}
                              <p class="text-xs font-medium">Chưa có mã vận đơn nào</p>
                              <p class="text-[11px] opacity-80 mt-0.5">Nhấn Ctrl+V vào ô trên để dán — mỗi mã tự động xuống 1 dòng</p>
                            </div>
                          `
                          : `
                            <table class="w-full text-left border-collapse">
                              <thead class="sticky top-0 text-[10px] uppercase tracking-wider border-b" style="background: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);">
                                <tr>
                                  <th class="py-1.5 pl-3 pr-2 w-10">#</th>
                                  <th class="py-1.5 px-2">Mã vận đơn</th>
                                  <th class="py-1.5 pr-2.5 w-16 text-right">Xóa</th>
                                </tr>
                              </thead>
                              <tbody class="divide-y text-xs" style="border-color: var(--border-subtle);">
                                ${this.pendingCodes
                                  .map(
                                    (item, idx) => `
                                    <tr class="transition-colors hover:bg-slate-500/10 ${idx === 0 ? "bg-sky-500/8" : ""}">
                                      <td class="py-1.5 pl-3 pr-2 font-mono-code text-[11px]" style="color: var(--text-muted);">${idx + 1}</td>
                                      <td class="py-1.5 px-2 font-mono-code text-xs select-text">
                                        <div class="flex items-center gap-2">
                                          <span class="truncate">${escapeHtml(item.code)}</span>
                                          ${
                                            idx === 0
                                              ? `<span class="text-[10px] font-sans font-semibold px-1.5 py-0.2 rounded" style="background: var(--accent-paste-soft); color: var(--accent-paste);">Tiếp theo</span>`
                                              : ""
                                          }
                                        </div>
                                      </td>
                                      <td class="py-1.5 pr-2.5 text-right">
                                        <button data-remove-pending="${item.id}" class="p-1 rounded hover:bg-rose-500/20 hover:text-rose-400 cursor-pointer transition-colors" style="color: var(--text-muted);" title="Xóa mã này">
                                          ${icon("x", "w-3.5 h-3.5")}
                                        </button>
                                      </td>
                                    </tr>
                                  `
                                  )
                                  .join("")}
                              </tbody>
                            </table>
                          `
                      }
                    </div>
                  </div>

                  <!-- RIGHT TABLE: BẢNG ĐÃ THỰC HIỆN + NÚT REVERSE -->
                  <div class="surface-card rounded-xl flex flex-col min-h-0 overflow-hidden">
                    <div class="shrink-0 px-3.5 py-2 border-b flex items-center justify-between gap-2" style="border-color: var(--border-subtle);">
                      <div class="flex items-center gap-2 min-w-0">
                        <span style="color: var(--accent-cta);">${icon("checkCircle", "w-4 h-4")}</span>
                        <h2 class="text-xs font-bold uppercase tracking-wider truncate">Bảng đã thực hiện</h2>
                        <span class="font-mono-code text-[11px] font-semibold px-1.5 py-0.5 rounded-full" style="background: var(--accent-cta-soft); color: var(--accent-cta);">${this.completedCodes.length}</span>
                      </div>
                      <div class="flex items-center gap-1.5">
                        <button
                          id="btn-reverse-all"
                          class="btn btn-amber text-[11px] py-1 px-2.5"
                          title="Đẩy ngược toàn bộ mã đã thực hiện quay lại bảng nhập"
                          ${this.completedCodes.length === 0 ? "disabled" : ""}
                        >
                          ${icon("reverse", "w-3.5 h-3.5")}
                          <span>Reverse</span>
                        </button>
                        <button id="btn-clear-completed" class="btn-icon !w-7 !h-7" title="Xóa lịch sử đã thực hiện" ${this.completedCodes.length === 0 ? "disabled" : ""}>
                          ${icon("trash", "w-3.5 h-3.5")}
                        </button>
                      </div>
                    </div>

                    <div class="flex-1 min-h-0 overflow-y-auto">
                      ${
                        this.completedCodes.length === 0
                          ? `
                            <div class="h-full flex flex-col items-center justify-center text-center px-4 py-6" style="color: var(--text-muted);">
                              ${icon("checkCircle", "w-7 h-7 opacity-40 mb-2")}
                              <p class="text-xs font-medium">Chưa có mã nào được thực hiện</p>
                              <p class="text-[11px] opacity-80 mt-0.5">Mã sau khi dán thành công sẽ tự động chuyển sang đây</p>
                            </div>
                          `
                          : `
                            <table class="w-full text-left border-collapse">
                              <thead class="sticky top-0 text-[10px] uppercase tracking-wider border-b" style="background: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);">
                                <tr>
                                  <th class="py-1.5 pl-3 pr-2 w-10">#</th>
                                  <th class="py-1.5 px-2">Mã đã dán</th>
                                  <th class="py-1.5 px-2 w-20">Thời gian</th>
                                  <th class="py-1.5 pr-2.5 w-16 text-right">Đẩy lại</th>
                                </tr>
                              </thead>
                              <tbody class="divide-y text-xs" style="border-color: var(--border-subtle);">
                                ${this.completedCodes
                                  .map(
                                    (item, idx) => `
                                    <tr class="transition-colors hover:bg-slate-500/10">
                                      <td class="py-1.5 pl-3 pr-2 font-mono-code text-[11px]" style="color: var(--text-muted);">${idx + 1}</td>
                                      <td class="py-1.5 px-2 font-mono-code text-xs select-text text-emerald-400">
                                        <span class="truncate block">${escapeHtml(item.code)}</span>
                                      </td>
                                      <td class="py-1.5 px-2 font-mono-code text-[11px]" style="color: var(--text-muted);">${escapeHtml(item.completedAt ?? "")}</td>
                                      <td class="py-1.5 pr-2.5 text-right">
                                        <button data-reverse-one="${item.id}" class="p-1 rounded hover:bg-amber-500/20 hover:text-amber-400 cursor-pointer transition-colors" style="color: var(--text-muted);" title="Đẩy ngược mã này về bảng nhập">
                                          ${icon("reverse", "w-3.5 h-3.5")}
                                        </button>
                                      </td>
                                    </tr>
                                  `
                                  )
                                  .join("")}
                              </tbody>
                            </table>
                          `
                      }
                    </div>
                  </div>
                </section>
              `
              : ""
          }

          <!-- RECORDED MOUSE STEPS PANEL -->
          <section class="flex-1 min-h-0 surface-card rounded-xl flex flex-col overflow-hidden">
            <div class="shrink-0 px-3.5 py-2 border-b flex flex-wrap items-center justify-between gap-2" style="border-color: var(--border-subtle);">
              <div class="flex items-center gap-2">
                <span style="color: var(--accent-cta);">${icon("crosshair", "w-4 h-4")}</span>
                <h2 class="text-xs font-bold uppercase tracking-wider">Danh sách thao tác chuột đã ghi</h2>
                <span class="font-mono-code text-[11px] font-semibold px-1.5 py-0.5 rounded-full" style="background: var(--accent-cta-soft); color: var(--accent-cta);">${this.steps.length} bước</span>
                ${
                  this.mode === "paste_code" && this.steps.length > 0 && !hasExplicitPaste
                    ? `<span class="text-[11px] px-2 py-0.5 rounded border border-sky-500/30" style="background: var(--accent-paste-soft); color: var(--accent-paste);">Mặc định dán mã sau Bước #1</span>`
                    : ""
                }
              </div>

              <div class="flex items-center gap-1.5">
                ${
                  this.mode === "paste_code"
                    ? `<button id="btn-insert-paste-step" class="btn btn-ghost text-[11px] py-1 px-2.5" title="Thêm bước Dán mã riêng biệt vào cuối danh sách">
                        ${icon("plus", "w-3.5 h-3.5")}
                        <span>Thêm bước Dán mã</span>
                      </button>`
                    : ""
                }
                <button id="btn-clear-steps" class="btn btn-ghost text-[11px] py-1 px-2.5" ${this.steps.length === 0 || this.isRunning ? "disabled" : ""}>
                  ${icon("trash", "w-3.5 h-3.5")}
                  <span>Xóa thao tác</span>
                </button>
              </div>
            </div>

            <div class="flex-1 min-h-0 overflow-y-auto">
              ${
                this.steps.length === 0
                  ? `
                    <div class="h-full flex flex-col items-center justify-center text-center px-6 py-8" style="color: var(--text-muted);">
                      ${icon("mouse", "w-9 h-9 opacity-35 mb-2.5")}
                      <p class="text-sm font-semibold" style="color: var(--text-secondary);">Chưa có thao tác chuột nào được lưu</p>
                      <p class="text-xs mt-1 max-w-md leading-relaxed">
                        Nhấn nút <strong style="color: var(--text-primary);">Ghi</strong> (hoặc phím tắt <span class="kbd-pill kbd-pill-subtle">${escapeHtml(this.settings.recordHotkey)}</span>), sau đó click vào các vị trí cần tự động trên màn hình. Nhấn <strong style="color: var(--text-primary);">Dừng ghi</strong> khi hoàn tất.
                      </p>
                    </div>
                  `
                  : `
                    <table class="w-full text-left border-collapse">
                      <thead class="sticky top-0 text-[10px] uppercase tracking-wider border-b" style="background: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);">
                        <tr>
                          <th class="py-2 pl-3.5 pr-2 w-12">Bước</th>
                          <th class="py-2 px-2">Loại thao tác</th>
                          <th class="py-2 px-2">Tọa độ (X, Y)</th>
                          <th class="py-2 px-2 w-28">Độ trễ (ms)</th>
                          ${this.mode === "paste_code" ? `<th class="py-2 px-2 w-32">Dán mã sau click</th>` : ""}
                          <th class="py-2 pr-3.5 w-28 text-right">Điều chỉnh</th>
                        </tr>
                      </thead>
                      <tbody class="divide-y text-xs" style="border-color: var(--border-subtle);">
                        ${this.steps
                          .map((step, idx) => {
                            const isDefaultPaste =
                              this.mode === "paste_code" &&
                              !hasExplicitPaste &&
                              idx === 0 &&
                              step.kind !== "paste_code";
                            return `
                              <tr data-step-row="${idx}" class="transition-colors hover:bg-slate-500/10">
                                <td class="py-2 pl-3.5 pr-2 font-mono-code font-semibold" style="color: var(--text-muted);">#${idx + 1}</td>
                                <td class="py-2 px-2">
                                  <select
                                    data-step-kind="${step.id}"
                                    class="rounded-md px-2 py-1 text-xs font-medium border cursor-pointer"
                                    style="background: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
                                    ${this.isRunning ? "disabled" : ""}
                                  >
                                    <option value="left_click" ${step.kind === "left_click" ? "selected" : ""}>Click trái</option>
                                    <option value="right_click" ${step.kind === "right_click" ? "selected" : ""}>Click phải</option>
                                    <option value="double_click" ${step.kind === "double_click" ? "selected" : ""}>Double Click</option>
                                    <option value="paste_code" ${step.kind === "paste_code" ? "selected" : ""}>Dán mã (Ctrl+V)</option>
                                  </select>
                                </td>
                                <td class="py-2 px-2 font-mono-code text-xs">
                                  ${
                                    step.kind === "paste_code"
                                      ? `<span class="px-2 py-0.5 rounded text-[11px]" style="background: var(--accent-paste-soft); color: var(--accent-paste);">Vị trí con trỏ hiện tại</span>`
                                      : `<span class="px-2 py-0.5 rounded" style="background: var(--bg-elevated);">(${step.x}, ${step.y})</span>`
                                  }
                                </td>
                                <td class="py-2 px-2">
                                  <input
                                    data-step-delay="${step.id}"
                                    type="number"
                                    min="0"
                                    max="60000"
                                    step="50"
                                    value="${step.delayMs}"
                                    class="w-20 px-2 py-1 rounded-md font-mono-code text-xs border"
                                    style="background: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
                                    ${this.isRunning ? "disabled" : ""}
                                  />
                                </td>
                                ${
                                  this.mode === "paste_code"
                                    ? `
                                      <td class="py-2 px-2">
                                        ${
                                          step.kind === "paste_code"
                                            ? `<span class="text-[11px] font-semibold" style="color: var(--accent-paste);">Bước dán mã</span>`
                                            : `<button
                                                data-toggle-paste="${step.id}"
                                                class="px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer transition-colors ${
                                                  step.pasteAfter || isDefaultPaste
                                                    ? "border-sky-500/50 text-sky-400"
                                                    : ""
                                                }"
                                                style="${
                                                  step.pasteAfter || isDefaultPaste
                                                    ? "background: var(--accent-paste-soft);"
                                                    : "background: transparent; border-color: var(--border-subtle); color: var(--text-muted);"
                                                }"
                                              >${step.pasteAfter ? "Có dán mã" : isDefaultPaste ? "Tự động dán" : "Chỉ click"}</button>`
                                        }
                                      </td>
                                    `
                                    : ""
                                }
                                <td class="py-2 pr-3.5 text-right">
                                  <div class="inline-flex items-center gap-1">
                                    <button data-move-up="${idx}" class="p-1 rounded hover:bg-slate-500/20 cursor-pointer disabled:opacity-30" style="color: var(--text-muted);" title="Di chuyển lên" ${idx === 0 || this.isRunning ? "disabled" : ""}>
                                      ${icon("arrowUp", "w-3.5 h-3.5")}
                                    </button>
                                    <button data-move-down="${idx}" class="p-1 rounded hover:bg-slate-500/20 cursor-pointer disabled:opacity-30" style="color: var(--text-muted);" title="Di chuyển xuống" ${idx === this.steps.length - 1 || this.isRunning ? "disabled" : ""}>
                                      ${icon("arrowDown", "w-3.5 h-3.5")}
                                    </button>
                                    <button data-delete-step="${step.id}" class="p-1 rounded hover:bg-rose-500/20 hover:text-rose-400 cursor-pointer disabled:opacity-30" style="color: var(--text-muted);" title="Xóa bước này" ${this.isRunning ? "disabled" : ""}>
                                      ${icon("trash", "w-3.5 h-3.5")}
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            `;
                          })
                          .join("")}
                      </tbody>
                    </table>
                  `
              }
            </div>
          </section>
        </main>

        <!-- FOOTER STATUS BAR -->
        <footer class="shrink-0 px-4 pb-3">
          <div class="surface-card rounded-xl px-3.5 py-2 flex flex-col gap-1.5">
            <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div class="flex items-center gap-2 min-w-0">
                <span class="w-2 h-2 rounded-full shrink-0 ${
                  this.isRecording
                    ? "bg-rose-500 rec-dot"
                    : this.isRunning
                    ? "bg-emerald-400 rec-dot"
                    : "bg-slate-400"
                }"></span>
                <span id="status-bar-text" class="truncate font-medium" style="color: var(--text-secondary);">${escapeHtml(this.statusText)}</span>
              </div>
              <div class="flex items-center gap-3 text-[11px] shrink-0" style="color: var(--text-muted);">
                <span>Chạy: <strong class="font-mono-code" style="color: var(--text-primary);">${escapeHtml(this.settings.startHotkey)}</strong></span>
                <span>Dừng: <strong class="font-mono-code" style="color: var(--text-primary);">${escapeHtml(this.settings.stopHotkey)}</strong></span>
                <span>Ghi: <strong class="font-mono-code" style="color: var(--text-primary);">${escapeHtml(this.settings.recordHotkey)}</strong></span>
              </div>
            </div>
            <div class="h-1 w-full rounded-full overflow-hidden" style="background: var(--bg-elevated);">
              <div id="progress-bar-fill" class="h-full transition-all duration-200" style="width: ${this.progressPercent}%; background: ${this.mode === "paste_code" ? "var(--accent-paste)" : "var(--accent-cta)"};"></div>
            </div>
          </div>
        </footer>

        <!-- SETTINGS MODAL -->
        ${this.showSettingsModal ? this.renderSettingsModal() : ""}

        <!-- TOAST CONTAINER -->
        <div id="toast-container" class="fixed top-4 right-4 z-50 flex flex-col gap-2 pointer-events-none"></div>
      </div>
    `;

    this.bindEvents();
    this.renderToasts();
  }

  private renderSettingsModal(): string {
    const renderHotkeyField = (
      field: "startHotkey" | "stopHotkey" | "recordHotkey",
      label: string,
      hint: string
    ) => {
      const capturing = this.capturingField === field;
      return `
        <div class="flex items-center justify-between gap-3 py-2.5 border-b" style="border-color: var(--border-subtle);">
          <div>
            <div class="text-xs font-semibold">${label}</div>
            <div class="text-[11px]" style="color: var(--text-muted);">${hint}</div>
          </div>
          <button
            data-capture-hotkey="${field}"
            class="min-w-[130px] px-3 py-1.5 rounded-lg font-mono-code text-xs font-semibold border cursor-pointer transition-colors ${
              capturing
                ? "border-emerald-400 text-emerald-300 bg-emerald-500/15"
                : ""
            }"
            style="${
              capturing
                ? ""
                : "background: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
            }"
          >
            ${capturing ? "Nhấn phím bất kỳ..." : escapeHtml(this.settings[field])}
          </button>
        </div>
      `;
    };

    return `
      <div id="settings-backdrop" class="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
        <div class="surface-card rounded-2xl w-full max-w-lg overflow-hidden" style="box-shadow: var(--shadow-modal);" role="dialog" aria-modal="true" aria-label="Cài đặt chương trình">
          <div class="px-5 py-3.5 border-b flex items-center justify-between" style="border-color: var(--border-subtle);">
            <div class="flex items-center gap-2">
              <span style="color: var(--accent-cta);">${icon("keyboard", "w-5 h-5")}</span>
              <h2 class="text-sm font-bold">Cài đặt phím tắt &amp; Thực thi</h2>
            </div>
            <button id="btn-close-settings" class="btn-icon !w-8 !h-8" aria-label="Đóng cài đặt">
              ${icon("x", "w-4 h-4")}
            </button>
          </div>

          <div class="px-5 py-4 max-h-[72vh] overflow-y-auto space-y-4">
            <!-- Hotkeys Section -->
            <div>
              <div class="flex items-center justify-between mb-1">
                <h3 class="text-[11px] font-bold uppercase tracking-wider" style="color: var(--text-muted);">Phím tắt toàn hệ thống (Global Hotkeys)</h3>
                <button id="btn-reset-hotkeys" class="text-[11px] inline-flex items-center gap-1 cursor-pointer hover:underline" style="color: var(--accent-paste);">
                  ${icon("rotateCcw", "w-3 h-3")}
                  <span>Mặc định</span>
                </button>
              </div>
              ${renderHotkeyField("startHotkey", "Phím tắt Thực hiện (Chạy)", "Bắt đầu chạy Click hoặc Dán mã từ bất kỳ cửa sổ nào")}
              ${renderHotkeyField("stopHotkey", "Phím tắt Dừng chương trình", "Dừng khẩn cấp quá trình chạy hoặc ghi chuột ngay lập tức")}
              ${renderHotkeyField("recordHotkey", "Phím tắt Ghi / Dừng ghi", "Bật hoặc tắt chế độ ghi tọa độ chuột")}
            </div>

            <!-- Execution Timing & Behavior -->
            <div class="space-y-3 pt-1">
              <h3 class="text-[11px] font-bold uppercase tracking-wider" style="color: var(--text-muted);">Tùy chọn thực thi &amp; Dán mã</h3>

              <div class="grid grid-cols-2 gap-3">
                <label class="block">
                  <span class="text-xs font-medium block mb-1">Trễ mặc định mỗi bước (ms)</span>
                  <input
                    id="set-default-delay"
                    type="number"
                    min="20"
                    max="30000"
                    step="50"
                    value="${this.settings.defaultDelayMs}"
                    class="w-full px-3 py-1.5 rounded-lg font-mono-code text-xs border"
                    style="background: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
                  />
                </label>

                <label class="block">
                  <span class="text-xs font-medium block mb-1">Đếm ngược trước khi chạy (giây)</span>
                  <input
                    id="set-countdown"
                    type="number"
                    min="0"
                    max="10"
                    value="${this.settings.countdownSec}"
                    class="w-full px-3 py-1.5 rounded-lg font-mono-code text-xs border"
                    style="background: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
                  />
                </label>
              </div>

              <label class="flex items-center justify-between gap-3 py-1.5 cursor-pointer">
                <span class="text-xs">Dùng thời gian trễ thực tế đã ghi cho từng bước</span>
                <input id="set-use-recorded-delay" type="checkbox" class="w-4 h-4 accent-emerald-500 cursor-pointer" ${this.settings.useRecordedDelay ? "checked" : ""} />
              </label>

              <label class="flex items-center justify-between gap-3 py-1.5 cursor-pointer">
                <span class="text-xs">Xóa ô nhập cũ trước khi dán mã (Ctrl+A → Delete → Ctrl+V)</span>
                <input id="set-clear-before-paste" type="checkbox" class="w-4 h-4 accent-emerald-500 cursor-pointer" ${this.settings.clearBeforePaste ? "checked" : ""} />
              </label>

              <label class="flex items-center justify-between gap-3 py-1.5 cursor-pointer">
                <span class="text-xs">Tự động nhấn Enter sau khi dán mã vận đơn</span>
                <input id="set-press-enter" type="checkbox" class="w-4 h-4 accent-emerald-500 cursor-pointer" ${this.settings.pressEnterAfterPaste ? "checked" : ""} />
              </label>
            </div>
          </div>

          <div class="px-5 py-3 border-t flex items-center justify-end gap-2" style="background: var(--bg-elevated); border-color: var(--border-subtle);">
            <button id="btn-save-close-settings" class="btn btn-cta text-xs">
              ${icon("check", "w-4 h-4")}
              <span>Lưu &amp; Đóng</span>
            </button>
          </div>
        </div>
      </div>
    `;
  }

  private bindEvents() {
    window.removeEventListener("keydown", this.handleGlobalKeydown, true);
    window.addEventListener("keydown", this.handleGlobalKeydown, true);

    document.getElementById("mode-click-only")?.addEventListener("click", () => this.setMode("click_only"));
    document.getElementById("mode-paste-code")?.addEventListener("click", () => this.setMode("paste_code"));
    document.getElementById("btn-toggle-waybill")?.addEventListener("click", () => this.toggleWaybillPanel());
    document.getElementById("btn-pin-top")?.addEventListener("click", () => this.toggleAlwaysOnTop());
    document.getElementById("btn-theme")?.addEventListener("click", () => this.toggleTheme());
    document.getElementById("btn-open-settings")?.addEventListener("click", () => this.openSettings());

    // Record / Stop Record
    document.getElementById("btn-record")?.addEventListener("click", () => this.startRecording());
    document.getElementById("btn-stop-record")?.addEventListener("click", () => this.stopRecording(false));

    // Execution
    document.getElementById("btn-start-click")?.addEventListener("click", () => this.runClickOnly());
    document.getElementById("btn-paste-execute")?.addEventListener("click", () => {
      this.runPasteCodes(this.settings.pasteSingleMode);
    });
    document.getElementById("btn-stop-exec")?.addEventListener("click", () => this.stopAll(false));

    document.getElementById("btn-paste-mode-all")?.addEventListener("click", () => {
      this.settings.pasteSingleMode = false;
      this.scheduleSave();
      this.render();
    });
    document.getElementById("btn-paste-mode-one")?.addEventListener("click", () => {
      this.settings.pasteSingleMode = true;
      this.scheduleSave();
      this.render();
    });

    const loopInput = document.getElementById("input-loop-count") as HTMLInputElement | null;
    loopInput?.addEventListener("change", () => {
      const val = Math.max(0, parseInt(loopInput.value || "1", 10) || 0);
      this.settings.loopCount = val;
      this.scheduleSave();
      this.render();
    });

    // Waybill Input Table (auto-newline on paste & Enter!)
    const quickInput = document.getElementById("waybill-quick-input") as HTMLTextAreaElement | null;
    if (quickInput) {
      quickInput.addEventListener("input", () => {
        this.draftPasteText = quickInput.value;
      });
      quickInput.addEventListener("paste", (e) => {
        const pasted = e.clipboardData?.getData("text") ?? "";
        if (pasted.trim()) {
          e.preventDefault();
          const combined = this.draftPasteText
            ? `${this.draftPasteText}\n${pasted}`
            : pasted;
          this.appendWaybillCodes(combined, true);
        }
      });
      quickInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          if (quickInput.value.trim()) {
            this.appendWaybillCodes(quickInput.value, false);
          }
        }
      });
    }

    document.getElementById("btn-add-waybill")?.addEventListener("click", () => {
      if (this.draftPasteText.trim()) {
        this.appendWaybillCodes(this.draftPasteText, true);
      }
    });
    document.getElementById("btn-paste-clipboard")?.addEventListener("click", () => {
      this.pasteFromClipboardToTable();
    });
    document.getElementById("btn-clear-pending")?.addEventListener("click", () => this.clearPendingCodes());
    document.getElementById("btn-reverse-all")?.addEventListener("click", () => this.reverseAllCompleted());
    document.getElementById("btn-clear-completed")?.addEventListener("click", () => this.clearCompletedCodes());

    document.querySelectorAll<HTMLElement>("[data-remove-pending]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.dataset.removePending) this.removePendingCode(btn.dataset.removePending);
      });
    });

    document.querySelectorAll<HTMLElement>("[data-reverse-one]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.dataset.reverseOne) this.reverseSingleCompleted(btn.dataset.reverseOne);
      });
    });

    // Macro steps controls
    document.getElementById("btn-insert-paste-step")?.addEventListener("click", () => {
      this.addExplicitPasteStep();
    });
    document.getElementById("btn-clear-steps")?.addEventListener("click", () => this.clearSteps());

    document.querySelectorAll<HTMLSelectElement>("[data-step-kind]").forEach((sel) => {
      sel.addEventListener("change", () => {
        if (sel.dataset.stepKind) {
          this.changeStepKind(sel.dataset.stepKind, sel.value as StepKind);
        }
      });
    });

    document.querySelectorAll<HTMLInputElement>("[data-step-delay]").forEach((inp) => {
      inp.addEventListener("change", () => {
        if (inp.dataset.stepDelay) {
          this.updateStepDelay(inp.dataset.stepDelay, parseInt(inp.value, 10));
        }
      });
    });

    document.querySelectorAll<HTMLElement>("[data-toggle-paste]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.dataset.togglePaste) this.toggleStepPasteAfter(btn.dataset.togglePaste);
      });
    });

    document.querySelectorAll<HTMLElement>("[data-move-up]").forEach((btn) => {
      btn.addEventListener("click", () => this.moveStep(Number(btn.dataset.moveUp), -1));
    });

    document.querySelectorAll<HTMLElement>("[data-move-down]").forEach((btn) => {
      btn.addEventListener("click", () => this.moveStep(Number(btn.dataset.moveDown), 1));
    });

    document.querySelectorAll<HTMLElement>("[data-delete-step]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.dataset.deleteStep) this.deleteStep(btn.dataset.deleteStep);
      });
    });

    // Settings modal bindings
    if (this.showSettingsModal) {
      document.getElementById("btn-close-settings")?.addEventListener("click", () => this.closeSettings());
      document.getElementById("btn-save-close-settings")?.addEventListener("click", () => this.closeSettings());
      document.getElementById("settings-backdrop")?.addEventListener("click", (e) => {
        if (e.target === e.currentTarget) this.closeSettings();
      });

      document.querySelectorAll<HTMLElement>("[data-capture-hotkey]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const field = btn.dataset.captureHotkey as "startHotkey" | "stopHotkey" | "recordHotkey";
          this.startHotkeyCapture(field);
        });
      });

      document.getElementById("btn-reset-hotkeys")?.addEventListener("click", async () => {
        this.settings.startHotkey = DEFAULT_SETTINGS.startHotkey;
        this.settings.stopHotkey = DEFAULT_SETTINGS.stopHotkey;
        this.settings.recordHotkey = DEFAULT_SETTINGS.recordHotkey;
        await this.stopHotkeyCapture();
        await invoke("update_hotkeys", {
          startHotkey: this.settings.startHotkey,
          stopHotkey: this.settings.stopHotkey,
          recordHotkey: this.settings.recordHotkey,
        }).catch(() => {});
        this.scheduleSave();
        this.addToast("info", "Đã khôi phục phím tắt mặc định (F6 / F7 / F8).");
        this.render();
      });

      const delayInp = document.getElementById("set-default-delay") as HTMLInputElement | null;
      delayInp?.addEventListener("change", () => {
        this.settings.defaultDelayMs = Math.max(20, parseInt(delayInp.value || "350", 10) || 350);
        this.scheduleSave();
      });

      const cdInp = document.getElementById("set-countdown") as HTMLInputElement | null;
      cdInp?.addEventListener("change", () => {
        this.settings.countdownSec = Math.max(0, Math.min(10, parseInt(cdInp.value || "1", 10) || 0));
        this.scheduleSave();
      });

      const recDelayChk = document.getElementById("set-use-recorded-delay") as HTMLInputElement | null;
      recDelayChk?.addEventListener("change", () => {
        this.settings.useRecordedDelay = recDelayChk.checked;
        this.scheduleSave();
      });

      const clearChk = document.getElementById("set-clear-before-paste") as HTMLInputElement | null;
      clearChk?.addEventListener("change", () => {
        this.settings.clearBeforePaste = clearChk.checked;
        this.scheduleSave();
      });

      const enterChk = document.getElementById("set-press-enter") as HTMLInputElement | null;
      enterChk?.addEventListener("change", () => {
        this.settings.pressEnterAfterPaste = enterChk.checked;
        this.scheduleSave();
      });
    }
  }
}

const app = new AutoClickApp();
app.init();
