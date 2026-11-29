<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { MapPin, Phone, Smartphone } from 'lucide-vue-next'
import { appStore } from '../stores/appStore'
</script>

<template>
  <footer class="site-footer">
    <div class="container footer-grid">
      <div>
        <div class="footer-brand">
          <img src="/logo.jpg" alt="ندای مسجد" class="footer-logo" />
          <h3 class="footer-title">{{ appStore.settings?.site_name || 'ندای مسجد' }}</h3>
        </div>
        <p class="footer-desc">
          {{ appStore.settings?.site_subtitle || 'رسانه رسمی مسجد و فعالیت‌های فرهنگی و اجتماعی' }}
        </p>

        <!-- Only Eitaa icon kept under description -->
        <a
          v-if="appStore.settings?.contact?.eitaa_channel_url"
          :href="appStore.settings.contact.eitaa_channel_url"
          target="_blank"
          rel="noopener"
          class="eitaa-icon-btn"
          aria-label="کانال ایتا"
          title="کانال ایتا"
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 5L2 12.5l7 2.5L19 7l-7 10 5.5 3.5L21 5z" />
          </svg>
        </a>
      </div>

      <div>
        <h4 class="footer-heading">بخش‌های سایت</h4>
        <div class="footer-links">
          <RouterLink to="/news">اخبار و اطلاعیه‌ها</RouterLink>
          <RouterLink to="/events">رویدادها و ثبت‌نام</RouterLink>
          <RouterLink to="/donations">نذورات و کمک‌های مردمی</RouterLink>
          <RouterLink to="/quran">قرآن و ادعیه</RouterLink>
          <RouterLink to="/youth">باشگاه نوجوانان</RouterLink>
          <RouterLink to="/basij">پایگاه بسیج مسجد</RouterLink>
          <RouterLink to="/media">آرشیو رسانه</RouterLink>
          <RouterLink to="/qa">پرسش و پاسخ شرعی</RouterLink>
          <RouterLink to="/contact">پیگیری کد و ارسال درخواست</RouterLink>
        </div>
      </div>

      <div>
        <h4 class="footer-heading">اطلاعات تماس مسجد</h4>
        <div class="contact-list">
          <div class="contact-item">
            <MapPin :size="16" />
            <span>{{ appStore.settings?.contact?.address || 'مسجد جامع — پایگاه ندای مسجد' }}</span>
          </div>
          <div v-if="appStore.settings?.contact?.phone" class="contact-item">
            <Phone :size="16" />
            <span dir="ltr">{{ appStore.settings.contact.phone }}</span>
          </div>
          <div v-if="appStore.settings?.contact?.mobile" class="contact-item">
            <Smartphone :size="16" />
            <span dir="ltr">{{ appStore.settings.contact.mobile }}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="footer-bottom">
      <div class="container footer-bottom-inner">
        <span>{{ appStore.settings?.contact?.footer_text || 'تمامی حقوق متعلق به پایگاه فرهنگی ندای مسجد است.' }}</span>
        <a href="/admin/" class="admin-link">پنل مدیریت</a>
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
  padding-block: 42px;
  display: grid;
  grid-template-columns: 1.4fr 1fr 1fr;
  gap: 28px;
}
@media (max-width: 820px) {
  .footer-grid { grid-template-columns: 1fr; }
}
.footer-brand { display: flex; align-items: center; gap: 12px; margin-bottom: 10px; }
.footer-logo { width: 44px; height: 44px; border-radius: 12px; object-fit: cover; }
.footer-title { margin: 0; font-size: 1.15rem; }
.footer-desc { color: var(--text-muted); margin: 0 0 14px; font-size: 0.9rem; }
.eitaa-icon-btn {
  width: 40px; height: 40px; border-radius: 12px;
  background: var(--accent-soft); color: #d97706;
  border: 1px solid rgba(212, 168, 71, 0.35);
  display: inline-grid; place-items: center; transition: transform 0.15s, background-color 0.15s;
}
.eitaa-icon-btn:hover { transform: translateY(-2px); background: var(--accent); color: #141108; }
.footer-heading { margin: 0 0 12px; font-size: 0.98rem; }
.footer-links { display: flex; flex-direction: column; gap: 8px; color: var(--text-muted); font-size: 0.89rem; }
.footer-links a:hover { color: var(--primary); }
.contact-list { display: flex; flex-direction: column; gap: 10px; color: var(--text-muted); font-size: 0.89rem; }
.contact-item { display: flex; align-items: center; gap: 8px; }
.footer-bottom { border-top: 1px solid var(--border-color); padding-block: 14px; font-size: 0.84rem; color: var(--text-muted); }
.footer-bottom-inner { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
.admin-link { color: var(--primary); font-weight: 600; }
</style>
