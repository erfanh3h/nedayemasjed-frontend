import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory('/'),
  scrollBehavior(to, _from, savedPosition) {
    if (savedPosition) {
      return new Promise((resolve) => {
        setTimeout(() => resolve(savedPosition), 30)
      })
    }
    if (to.hash) {
      return { el: to.hash, behavior: 'smooth' }
    }
    return { top: 0 }
  },
  routes: [
    { path: '/', name: 'home', component: () => import('../views/HomeView.vue') },
    { path: '/news', name: 'news', component: () => import('../views/NewsListView.vue') },
    { path: '/news/:slug', name: 'news-detail', component: () => import('../views/NewsDetailView.vue') },
    { path: '/events', name: 'events', component: () => import('../views/EventsListView.vue') },
    { path: '/events/:slug', name: 'event-detail', component: () => import('../views/EventDetailView.vue') },
    { path: '/donations', name: 'donations', component: () => import('../views/DonationsView.vue') },
    { path: '/media', name: 'media', component: () => import('../views/MediaGalleryView.vue') },
    { path: '/quran', name: 'quran', component: () => import('../views/QuranView.vue') },
    { path: '/youth', name: 'youth', component: () => import('../views/YouthView.vue') },
    { path: '/basij', name: 'basij', component: () => import('../views/BasijView.vue') },
    { path: '/transparency', name: 'transparency', component: () => import('../views/TransparencyView.vue') },
    { path: '/qa', name: 'qa', component: () => import('../views/QaView.vue') },
    { path: '/tags', name: 'tags-directory', component: () => import('../views/HashtagView.vue') },
    { path: '/tags/:tag', name: 'tag-detail', component: () => import('../views/HashtagView.vue') },
    { path: '/contact', name: 'contact', component: () => import('../views/ContactView.vue') },
    { path: '/track', name: 'track', component: () => import('../views/ContactView.vue') },
    { path: '/auth', name: 'auth', component: () => import('../views/AuthView.vue') },
    { path: '/profile', name: 'profile', component: () => import('../views/ProfileView.vue') },
    { path: '/payment/callback', name: 'payment-callback', component: () => import('../views/PaymentCallbackView.vue') },
  ],
})

// Temporarily hidden/inaccessible routes
const HIDDEN_ROUTES = new Set(['/basij', '/transparency', '/contact', '/track', '/auth', '/profile'])
router.beforeEach((to) => {
  if (HIDDEN_ROUTES.has(to.path)) {
    return { path: '/' }
  }
})

export default router
