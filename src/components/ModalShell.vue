<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue';
import { X } from 'lucide-vue-next';

const props = withDefaults(
  defineProps<{
    open: boolean;
    title?: string;
    eyebrow?: string;
    size?: 'sm' | 'md' | 'lg' | 'xl';
    closable?: boolean;
    variant?: 'center' | 'sheet';
    panelClass?: string;
  }>(),
  {
    title: '',
    eyebrow: '',
    size: 'md',
    closable: true,
    variant: 'center',
    panelClass: '',
  },
);

const emit = defineEmits<{ close: [] }>();
const panel = ref<HTMLElement | null>(null);
const titleId = `modal-title-${useId()}`;
let previousOverflow = '';

function requestClose(): void {
  if (props.closable) emit('close');
}

function onKeydown(event: KeyboardEvent): void {
  if (!props.open) return;
  if (event.key === 'Escape' && props.closable) {
    event.preventDefault();
    requestClose();
    return;
  }
  if (event.key !== 'Tab') return;
  const root = panel.value;
  if (!root) return;
  const focusable = Array.from(
    root.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((element) => element.offsetParent !== null);
  if (focusable.length === 0) {
    event.preventDefault();
    root.focus();
    return;
  }
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && (document.activeElement === first || document.activeElement === root)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

watch(
  () => props.open,
  async (open) => {
    if (open) {
      previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      await nextTick();
      panel.value?.focus();
    } else {
      document.body.style.overflow = previousOverflow;
    }
  },
);

onMounted(() => document.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeydown);
  if (props.open) document.body.style.overflow = previousOverflow;
});
</script>

<template>
  <Teleport to="body">
    <Transition name="modal">
      <div
        v-if="open"
        class="modal-backdrop"
        :class="[`modal-backdrop--${variant}`, `modal-size--${size}`]"
        @mousedown.self="requestClose"
      >
        <section
          ref="panel"
          class="modal-panel"
          :class="panelClass"
          role="dialog"
          aria-modal="true"
          :aria-labelledby="title ? titleId : undefined"
          tabindex="-1"
        >
          <div class="modal-panel__glow" aria-hidden="true"></div>
          <header v-if="title || eyebrow || closable" class="modal-header">
            <div class="modal-header__copy">
              <span v-if="eyebrow" class="eyebrow modal-header__eyebrow">{{ eyebrow }}</span>
              <h2 v-if="title" :id="titleId" class="modal-header__title">{{ title }}</h2>
            </div>
            <button
              v-if="closable"
              type="button"
              class="icon-button modal-header__close"
              aria-label="关闭"
              @click="requestClose"
            >
              <X :size="19" :stroke-width="1.6" aria-hidden="true" />
            </button>
          </header>
          <div class="modal-body">
            <slot />
          </div>
          <footer v-if="$slots.footer" class="modal-footer">
            <slot name="footer" />
          </footer>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  z-index: 1000;
  display: flex;
  inset: 0;
  align-items: center;
  justify-content: center;
  padding: 24px;
  overflow-y: auto;
  background: rgba(1, 8, 5, 0.72);
  backdrop-filter: blur(11px) saturate(0.85);
  -webkit-backdrop-filter: blur(11px) saturate(0.85);
}

.modal-panel {
  position: relative;
  display: flex;
  width: min(100%, 560px);
  max-height: min(88dvh, 880px);
  flex-direction: column;
  overflow: hidden;
  border: 1px solid rgba(231, 198, 143, 0.24);
  border-radius: 24px;
  color: #f2eadc;
  background:
    radial-gradient(120% 90% at 100% 0%, rgba(65, 130, 102, 0.15), transparent 50%),
    linear-gradient(155deg, #152a20 0%, #0a1812 48%, #06100c 100%);
  box-shadow:
    0 40px 110px rgba(0, 0, 0, 0.65),
    inset 0 1px 0 rgba(255, 255, 255, 0.07);
  outline: none;
}

.modal-panel::before {
  position: absolute;
  top: 0;
  left: 16%;
  width: 54%;
  height: 1px;
  content: "";
  background: linear-gradient(90deg, transparent, rgba(240, 211, 162, 0.72), transparent);
  pointer-events: none;
  z-index: 2;
}

.modal-panel__glow {
  position: absolute;
  top: -140px;
  right: -100px;
  width: 300px;
  height: 300px;
  border-radius: 50%;
  background: rgba(74, 159, 123, 0.16);
  filter: blur(70px);
  pointer-events: none;
}

.modal-size--sm .modal-panel {
  width: min(100%, 400px);
}

.modal-size--md .modal-panel {
  width: min(100%, 560px);
}

.modal-size--lg .modal-panel {
  width: min(100%, 780px);
}

.modal-size--xl .modal-panel {
  width: min(100%, 980px);
}

.modal-header {
  position: relative;
  z-index: 1;
  display: flex;
  flex: none;
  align-items: flex-start;
  justify-content: space-between;
  gap: 18px;
  padding: 26px 26px 0 30px;
}

.modal-header__copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 7px;
}

.modal-header__eyebrow {
  color: rgba(226, 194, 141, 0.7);
  font-size: 10.5px;
}

.modal-header__title {
  margin: 0;
  color: #f7efe0;
  font-family: "Songti SC", "STSong", "Noto Serif CJK SC", Georgia, serif;
  font-size: clamp(24px, 2.6vw, 32px);
  font-weight: 600;
  letter-spacing: 0.02em;
  line-height: 1.25;
  text-wrap: balance;
}

.modal-header__close {
  flex: none;
  margin-top: -2px;
}

.modal-body {
  position: relative;
  z-index: 1;
  min-height: 0;
  flex: 1;
  padding: 20px 30px 26px;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-color: rgba(223, 184, 119, 0.35) transparent;
  scrollbar-width: thin;
}

.modal-footer {
  position: relative;
  z-index: 1;
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: 16px 30px 24px;
  border-top: 1px solid rgba(232, 214, 183, 0.08);
  background: rgba(4, 14, 10, 0.32);
}

.modal-enter-active,
.modal-leave-active {
  transition: opacity 220ms ease;
}

.modal-enter-active .modal-panel,
.modal-leave-active .modal-panel {
  transition:
    transform 260ms cubic-bezier(0.2, 0.85, 0.25, 1),
    opacity 220ms ease;
}

.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}

.modal-enter-from .modal-panel,
.modal-leave-to .modal-panel {
  opacity: 0;
  transform: translateY(16px) scale(0.975);
}

@media (max-width: 640px) {
  .modal-backdrop {
    align-items: center;
    padding: 14px;
  }

  .modal-backdrop--sheet {
    align-items: flex-end;
    padding: 0;
  }

  .modal-backdrop--sheet .modal-panel {
    width: 100%;
    max-height: 90dvh;
    border-radius: 22px 22px 0 0;
    padding-bottom: env(safe-area-inset-bottom, 0px);
    animation: sheet-in 280ms cubic-bezier(0.2, 0.85, 0.25, 1);
  }

  .modal-panel {
    max-height: 92dvh;
    border-radius: 20px;
  }

  .modal-header {
    padding: 21px 17px 0 20px;
  }

  .modal-body {
    padding: 16px 20px 22px;
  }

  .modal-footer {
    padding: 14px 20px 20px;
  }

  .modal-header__title {
    font-size: 24px;
  }
}

@keyframes sheet-in {
  from {
    transform: translateY(100%);
  }
  to {
    transform: translateY(0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .modal-enter-active,
  .modal-leave-active,
  .modal-enter-active .modal-panel,
  .modal-leave-active .modal-panel {
    transition: none;
  }
  .modal-backdrop--sheet .modal-panel {
    animation: none;
  }
}
</style>
