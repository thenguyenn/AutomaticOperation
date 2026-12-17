export type StepKind = "left_click" | "right_click" | "double_click" | "paste_code";

export type AppMode = "click_only" | "paste_code";

export interface MacroStep {
  id: string;
  kind: StepKind;
  x: number;
  y: number;
  delayMs: number;
  pasteAfter: boolean;
  label: string;
}

export interface WaybillItem {
  id: string;
  code: string;
  completedAt?: string | null;
}

export interface AppSettings {
  startHotkey: string;
  stopHotkey: string;
  recordHotkey: string;
  useRecordedDelay: boolean;
  defaultDelayMs: number;
  clearBeforePaste: boolean;
  pressEnterAfterPaste: boolean;
  countdownSec: number;
  alwaysOnTop: boolean;
  loopCount: number;
  theme: "dark" | "light";
  pasteSingleMode: boolean;
}

export interface PersistedState {
  mode: AppMode;
  steps: MacroStep[];
  settings: AppSettings;
  pendingCodes: WaybillItem[];
  completedCodes: WaybillItem[];
}

export interface RecordedClickEvent {
  kind: StepKind;
  x: number;
  y: number;
  delayMs: number;
}

export interface ExecutionProgressEvent {
  currentIndex: number;
  total: number;
  currentStep: number;
  totalSteps: number;
  currentCode: string | null;
  status: string;
}

export interface CodeCompletedEvent {
  id: string;
  code: string;
}

export interface ExecutionFinishedEvent {
  reason: "completed" | "stopped" | "error";
  processedCount: number;
  message: string;
}

export const DEFAULT_SETTINGS: AppSettings = {
  startHotkey: "F6",
  stopHotkey: "F7",
  recordHotkey: "F8",
  useRecordedDelay: false,
  defaultDelayMs: 350,
  clearBeforePaste: true,
  pressEnterAfterPaste: false,
  countdownSec: 1,
  alwaysOnTop: false,
  loopCount: 1,
  theme: "dark",
  pasteSingleMode: false,
};
