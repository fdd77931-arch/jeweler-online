<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Check, Crown } from 'lucide-vue-next';
import type { Noble } from '@shared/types';
import ModalShell from './ModalShell.vue';
import NobleCard from './NobleCard.vue';

const props = defineProps<{
  open: boolean;
  nobles: Noble[];
}>();
const emit = defineEmits<{ choose: [nobleId: string] }>();

const chosenId = ref('');

watch(
  () => props.open,
  (open) => {
    if (open) chosenId.value = '';
  },
);

const chosen = computed(() => props.nobles.find((noble) => noble.id === chosenId.value) ?? null);

function choose(): void {
  if (chosenId.value) emit('choose', chosenId.value);
}
</script>

<template>
  <ModalShell
    :open="open"
    eyebrow="A Patron Calls"
    title="不止一位贵族，向你递来了橄榄枝"
    size="lg"
    variant="sheet"
    :closable="false"
  >
    <div class="noble-choice">
      <p class="noble-choice__lead">
        你已同时满足了这几位贵族的要求。选择其中一位加入你的牌桌，获得 <b>3 分</b>声望；其余的会继续留在牌桌上等待下一位商人。
      </p>
      <div class="noble-choice__options" role="radiogroup" aria-label="选择一位贵族">
        <button
          v-for="noble in nobles"
          :key="noble.id"
          type="button"
          class="noble-choice__option"
          :class="{ 'is-chosen': chosenId === noble.id }"
          role="radio"
          :aria-checked="chosenId === noble.id"
          :aria-label="`选择这位贵族，${noble.points} 分`"
          @click="chosenId = noble.id"
        >
          <NobleCard :noble="noble" met />
          <span class="noble-choice__radio" aria-hidden="true">
            <Check v-if="chosenId === noble.id" :size="14" :stroke-width="2.4" />
          </span>
        </button>
      </div>
      <p class="noble-choice__hint">
        <Crown :size="13" :stroke-width="1.5" aria-hidden="true" />
        若超时未选择，系统会为你邀请第一位贵族。
      </p>
    </div>
    <template #footer>
      <button type="button" class="btn btn--primary" :disabled="!chosen" @click="choose">
        {{ chosen ? '邀请这位贵族 · +3 分' : '请先选择一位贵族' }}
      </button>
    </template>
  </ModalShell>
</template>

<style scoped>
.noble-choice {
  display: flex;
  flex-direction: column;
  gap: 17px;
}

.noble-choice__lead {
  color: rgba(235, 220, 195, 0.7);
  font-size: 12px;
  line-height: 1.8;
}

.noble-choice__lead b {
  color: var(--gold-bright);
  font-weight: 650;
}

.noble-choice__options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.noble-choice__option {
  position: relative;
  display: block;
  padding: 0;
  border: 0;
  border-radius: 12px;
  background: transparent;
  cursor: pointer;
  transition: transform 180ms var(--ease-out);
}

.noble-choice__option :deep(.noble-card) {
  pointer-events: none;
}

.noble-choice__option:hover {
  transform: translateY(-2px);
}

.noble-choice__option:focus-visible {
  outline: 2px solid #efd19a;
  outline-offset: 3px;
}

.noble-choice__option.is-chosen {
  box-shadow:
    0 0 0 2px #e5be80,
    0 0 0 5px rgba(226, 188, 123, 0.18);
  transform: translateY(-2px);
}

.noble-choice__radio {
  position: absolute;
  top: -7px;
  right: -6px;
  z-index: 2;
  display: grid;
  width: 25px;
  height: 25px;
  place-items: center;
  border: 1px solid rgba(230, 198, 143, 0.45);
  border-radius: 50%;
  color: #2b2114;
  background: rgba(7, 23, 16, 0.92);
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.3);
}

.noble-choice__option.is-chosen .noble-choice__radio {
  background: linear-gradient(135deg, #f2ddb7, #d0a260);
}

.noble-choice__hint {
  display: flex;
  align-items: center;
  gap: 7px;
  color: rgba(232, 211, 175, 0.4);
  font-size: 10px;
}

.noble-choice__hint svg {
  color: rgba(226, 188, 124, 0.67);
}

@media (max-width: 560px) {
  .noble-choice__options {
    grid-template-columns: 1fr;
  }
}
</style>
