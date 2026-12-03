<script setup lang="ts">
import { onMounted } from 'vue'
import { RouterView } from 'vue-router'
import AppFooter from './components/AppFooter.vue'
import AppHeader from './components/AppHeader.vue'
import GlobalAudioPlayer from './components/GlobalAudioPlayer.vue'
import { appStore } from './stores/appStore'
import { audioStore } from './stores/audioStore'

onMounted(() => {
  appStore.init()
})
</script>

<template>
  <div class="app-shell" :class="{ 'has-global-audio': audioStore.hasActiveTrack }">
    <a href="#main-content" class="skip-link">پرش به محتوای اصلی</a>
    <AppHeader />
    <main id="main-content" class="app-main" tabindex="-1">
      <RouterView v-slot="{ Component }">
        <KeepAlive :include="['HomeView', 'NewsListView', 'EventsListView', 'DonationsView', 'MediaGalleryView', 'QaView', 'QuranView', 'YouthView', 'BasijView', 'TransparencyView']">
          <component :is="Component" />
        </KeepAlive>
      </RouterView>
    </main>
    <AppFooter />
    <GlobalAudioPlayer />

    <div class="toast-stack" role="status" aria-live="polite" aria-atomic="false">
      <div v-for="t in appStore.toasts" :key="t.id" class="toast" :class="`toast-${t.type}`" :role="t.type === 'error' ? 'alert' : undefined">
        {{ t.message }}
      </div>
    </div>
  </div>
</template>

<style scoped>
.app-shell { min-height: 100vh; display: flex; flex-direction: column; }
.app-shell.has-global-audio { padding-bottom: 92px; }
.app-main { flex: 1; }
</style>
