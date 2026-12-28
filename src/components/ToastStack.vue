<script setup lang="ts">
import { CheckCircle2, CircleAlert, Info, TriangleAlert, X } from 'lucide-vue-next';
import { dismissToast, toasts } from '@/lib/toast';

const icons = {
  info: Info,
  success: CheckCircle2,
  error: CircleAlert,
  warning: TriangleAlert,
};
</script>

<template>
  <div class="toast-stack" aria-live="polite" aria-atomic="false">
    <TransitionGroup name="toast">
      <div v-for="toast in toasts" :key="toast.id" class="toast" :class="`toast--${toast.tone}`" role="status">
        <component :is="icons[toast.tone]" class="toast__icon" :size="16" :stroke-width="1.9" aria-hidden="true" />
        <span class="toast__message">{{ toast.message }}</span>
        <button type="button" class="toast__close" aria-label="关闭提示" @click="dismissToast(toast.id)">
          <X :size="13" aria-hidden="true" />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.toast-stack {
  position: fixed;
  z-index: 2000;
  bottom: max(22px, env(safe-area-inset-bottom));
  left: 50%;
  display: flex;
  width: min(92vw, 430px);
  flex-direction: column;
  align-items: center;
  gap: 8px;
  transform: translateX(-50%);
  pointer-events: none;
}

.toast {
  display: flex;
  width: fit-content;
  max-width: 100%;
  align-items: center;
  gap: 9px;
  padding: 11px 13px 11px 15px;
  border: 1px solid rgba(231, 205, 158, 0.22);
  border-radius: 14px;
  color: #f3e9d7;
  font-size: 13px;
  font-weight: 500;
  line-height: 1.35;
  background: rgba(9, 25, 18, 0.95);
  box-shadow:
    0 16px 40px rgba(0, 0, 0, 0.42),
    inset 0 1px 0 rgba(255, 255, 255, 0.06);
  backdrop-filter: blur(16px);
  pointer-events: auto;
}

.toast--success {
  border-color: rgba(105, 190, 147, 0.35);
}

.toast--error {
  border-color: rgba(236, 120, 133, 0.4);
}

.toast--warning {
  border-color: rgba(231, 182, 102, 0.4);
}

.toast__icon {
  flex: none;
  color: #e3bc7e;
}

.toast--success .toast__icon {
  color: #83d0ac;
}

.toast--error .toast__icon {
  color: #f08a96;
}

.toast--warning .toast__icon {
  color: #e8bc79;
}

.toast__message {
  min-width: 0;
}

.toast__close {
  display: grid;
  flex: none;
  width: 22px;
  height: 22px;
  margin-left: 2px;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 50%;
  color: rgba(245, 232, 210, 0.46);
  background: transparent;
  cursor: pointer;
}

.toast__close:hover {
  color: #f5e8d2;
  background: rgba(255, 255, 255, 0.08);
}

.toast-enter-active,
.toast-leave-active {
  transition:
    opacity 220ms ease,
    transform 240ms cubic-bezier(0.2, 0.8, 0.2, 1);
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(8px) scale(0.97);
}

@media (max-width: 900px) {
  .toast-stack {
    top: max(70px, calc(env(safe-area-inset-top) + 62px));
    bottom: auto;
  }
}
</style>
