<script setup lang="ts">
import { onMounted } from 'vue'
import { RouterView } from 'vue-router'
import AppFooter from './components/AppFooter.vue'
import AppHeader from './components/AppHeader.vue'
import { appStore } from './stores/appStore'

onMounted(() => {
  appStore.init()
})
</script>

<template>
  <div class="app-shell">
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

    <div class="toast-stack" role="status" aria-live="polite" aria-atomic="false">
      <div v-for="t in appStore.toasts" :key="t.id" class="toast" :class="`toast-${t.type}`" :role="t.type === 'error' ? 'alert' : undefined">
        {{ t.message }}
      </div>
    </div>
  </div>
</template>

<style scoped>
.app-shell { min-height: 100vh; display: flex; flex-direction: column; }
.app-main { flex: 1; }
</style>
