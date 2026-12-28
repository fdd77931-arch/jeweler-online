import { reactive } from 'vue';

export type ToastTone = 'info' | 'success' | 'error' | 'warning';

export interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

export const toasts = reactive<ToastItem[]>([]);
let toastId = 0;

export function notify(message: string, tone: ToastTone = 'info', duration = 3800): void {
  const id = ++toastId;
  toasts.push({ id, message, tone });
  if (toasts.length > 4) toasts.splice(0, toasts.length - 4);
  window.setTimeout(() => dismissToast(id), duration);
}

export function dismissToast(id: number): void {
  const index = toasts.findIndex((toast) => toast.id === id);
  if (index >= 0) toasts.splice(index, 1);
}
