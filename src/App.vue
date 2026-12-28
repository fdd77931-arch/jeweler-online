<script setup lang="ts">
import { onBeforeUnmount, onMounted, watch } from 'vue';
import ToastStack from '@/components/ToastStack.vue';
import { unlockAudio } from '@/lib/audio';
import { preferences } from '@/lib/gameSession';

function applyMotion(): void {
  document.documentElement.dataset.motion = preferences.motion ? 'full' : 'reduced';
}

function handleFirstGesture(): void {
  unlockAudio();
}

watch(() => preferences.motion, applyMotion, { immediate: true });

onMounted(() => {
  applyMotion();
  window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
  window.addEventListener('keydown', handleFirstGesture);
});

onBeforeUnmount(() => {
  window.removeEventListener('pointerdown', handleFirstGesture);
  window.removeEventListener('keydown', handleFirstGesture);
});
</script>

<template>
  <RouterView v-slot="{ Component, route }">
    <Transition name="page" mode="out-in">
      <component :is="Component" :key="route.fullPath" />
    </Transition>
  </RouterView>
  <ToastStack />
</template>
