<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { MapPin, Phone, Send } from 'lucide-vue-next'
import { appStore } from '../stores/appStore'
</script>

<template>
  <footer class="site-footer">
    <div class="container footer-grid">
      <div>
        <h3 class="footer-title">{{ appStore.settings?.site_name || 'ندای مسجد' }}</h3>
        <p class="footer-desc">
          {{ appStore.settings?.site_subtitle || 'رسانه رسمی مسجد و فعالیت‌های فرهنگی و اجتماعی' }}
        </p>
        <a
          v-if="appStore.settings?.contact?.eitaa_channel_url"
          :href="appStore.settings.contact.eitaa_channel_url"
          target="_blank"
          rel="noopener"
          class="btn btn-accent"
        >
          <Send :size="16" />
          <span>عضویت در کانال ایتا ({{ appStore.settings.contact.eitaa_id }})</span>
        </a>
      </div>

      <div>
        <h4 class="footer-heading">دسترسی سریع</h4>
        <div class="footer-links">
          <RouterLink to="/news">اخبار و اطلاعیه‌ها</RouterLink>
          <RouterLink to="/events">رویدادها و ثبت‌نام</RouterLink>
          <RouterLink to="/donations">نذورات و کمک‌های مردمی</RouterLink>
          <RouterLink to="/media">آرشیو رسانه</RouterLink>
          <RouterLink to="/contact">پیگیری کد و ارسال درخواست</RouterLink>
        </div>
      </div>

      <div>
        <h4 class="footer-heading">اطلاعات تماس</h4>
        <div class="contact-list">
          <div class="contact-item">
            <MapPin :size="16" />
            <span>{{ appStore.settings?.contact?.address || 'مسجد جامع — پایگاه ندای مسجد' }}</span>
          </div>
          <div class="contact-item">
            <Phone :size="16" />
            <span dir="ltr">{{ appStore.settings?.contact?.phone || '021-00000000' }}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="footer-bottom">
      <div class="container footer-bottom-inner">
        <span>{{ appStore.settings?.contact?.footer_text || 'تمامی حقوق متعلق به پایگاه فرهنگی ندای مسجد است.' }}</span>
        <a href="/admin/" class="admin-link">ورود مدیران سیستم</a>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.site-footer {
  margin-top: 64px;
  background: var(--bg-card);
  border-top: 1px solid var(--border-color);
}
.footer-grid {
  padding-block: 40px;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 28px;
}
.footer-title {
  margin: 0 0 8px;
  font-size: 1.25rem;
}
.footer-desc {
  color: var(--text-muted);
  margin: 0 0 16px;
  font-size: 0.92rem;
}
.footer-heading {
  margin: 0 0 12px;
  font-size: 1rem;
}
.footer-links {
  display: flex;
  flex-direction: column;
  gap: 8px;
  color: var(--text-muted);
  font-size: 0.9rem;
}
.footer-links a:hover {
  color: var(--primary);
}
.contact-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  color: var(--text-muted);
  font-size: 0.9rem;
}
.contact-item {
  display: flex;
  align-items: center;
  gap: 8px;
}
.footer-bottom {
  border-top: 1px solid var(--border-color);
  padding-block: 14px;
  font-size: 0.85rem;
  color: var(--text-muted);
}
.footer-bottom-inner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.admin-link {
  color: var(--primary);
  font-weight: 600;
}
</style>
