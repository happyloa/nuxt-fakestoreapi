import { defineStore } from "pinia";

export interface Toast {
  id: number;
  message: string;
  variant: "success" | "error" | "info";
}

// Long enough to read: at least 5 s, more for longer messages.
const MIN_DURATION_MS = 5_000;
const PER_CHARACTER_MS = 60;

/**
 * 全域 Toast 通知。錯誤通知會留到使用者關閉；其他通知依長度自動消失，
 * 滑鼠停留或鍵盤焦點在通知上時暫停計時（WCAG 2.2.1）。
 */
export const useNotificationsStore = defineStore("notifications", () => {
  const toasts = ref<Toast[]>([]);
  const timers = new Map<
    number,
    { remaining: number; startedAt: number; handle?: ReturnType<typeof setTimeout> }
  >();
  let nextId = 0;
  type Reason = "hover" | "focus";
  const paused = new Set<Reason>();

  const remove = (id: number) => {
    clearTimeout(timers.get(id)?.handle);
    timers.delete(id);
    if (toasts.value.length === 1) paused.clear();
    toasts.value = toasts.value.filter((toast) => toast.id !== id);
  };

  const start = (id: number) => {
    const timer = timers.get(id);
    if (!timer) return;
    timer.startedAt = Date.now();
    timer.handle = setTimeout(() => remove(id), timer.remaining);
  };

  const add = (message: string, variant: Toast["variant"]) => {
    // A counter instead of crypto.randomUUID(), which needs a secure context.
    const id = ++nextId;
    const repeated = toasts.value.find((toast) => toast.message === message);
    toasts.value.push({ id, message, variant });
    // After the push: removing the only toast would also end a pause.
    if (repeated) remove(repeated.id);
    if (variant === "error") return;
    timers.set(id, {
      remaining: Math.max(MIN_DURATION_MS, message.length * PER_CHARACTER_MS),
      startedAt: 0,
    });
    if (!paused.size) start(id);
  };

  const pause = (reason: Reason) => {
    const wasPaused = paused.size > 0;
    paused.add(reason);
    if (wasPaused) return;
    for (const timer of timers.values()) {
      clearTimeout(timer.handle);
      timer.remaining = Math.max(1_000, timer.remaining - (Date.now() - timer.startedAt));
    }
  };

  const resume = (reason: Reason) => {
    if (!paused.delete(reason) || paused.size) return;
    for (const id of timers.keys()) start(id);
  };

  return {
    toasts,
    remove,
    pause,
    resume,
    success: (message: string) => add(message, "success"),
    error: (message: string) => add(message, "error"),
    info: (message: string) => add(message, "info"),
  };
});
