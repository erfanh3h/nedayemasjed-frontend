<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { MapPin, Phone, Smartphone } from 'lucide-vue-next'
import { appStore } from '../stores/appStore'
</script>

<template>
  <footer class="site-footer">
    <div class="container footer-grid">
      <div class="footer-brand-col">
        <div class="footer-brand">
          <img src="/logo.jpg" alt="ندای مسجد" class="footer-logo" />
          <div>
            <h3 class="footer-title">{{ appStore.settings?.site_name || 'ندای مسجد' }}</h3>
            <span class="footer-sub">پایگاه فرهنگی، مذهبی و اجتماعی محله</span>
          </div>
        </div>
        <p class="footer-desc">
          {{ appStore.settings?.site_subtitle || 'رسانه رسمی مسجد، اطلاع‌رسانی مراسمات، رویدادهای آموزشی و نذورات مردمی' }}
        </p>
        <a
          v-if="appStore.settings?.contact?.eitaa_channel_url"
          :href="appStore.settings.contact.eitaa_channel_url"
          target="_blank"
          rel="noopener"
          class="eitaa-link"
          aria-label="کانال رسمی ایتا"
        >
          <img src="/eitaa-icon.png" alt="ایتا" class="eitaa-img" />
          <span>عضویت در کانال ایتای مسجد</span>
        </a>
      </div>

      <div>
        <h4 class="footer-heading">بخش‌های اصلی</h4>
        <div class="footer-links">
          <RouterLink to="/news">اخبار و اطلاعیه‌ها</RouterLink>
          <RouterLink to="/events">رویدادها و ثبت‌نام</RouterLink>
          <RouterLink to="/donations">نذورات و کمک‌های مردمی</RouterLink>
          <RouterLink to="/quran">قرآن کریم و ادعیه</RouterLink>
          <RouterLink to="/media">آرشیو رسانه و سخنرانی</RouterLink>
        </div>
      </div>

      <div>
        <h4 class="footer-heading">تشکل‌ها و خدمات</h4>
        <div class="footer-links">
          <RouterLink to="/youth">باشگاه نوجوانان</RouterLink>
          <RouterLink to="/basij">پایگاه مقاومت بسیج</RouterLink>
          <RouterLink to="/qa">پرسش و پاسخ شرعی</RouterLink>
          <RouterLink to="/transparency">شفافیت مالی و نذورات</RouterLink>
          <RouterLink to="/contact">پیگیری کد و تماس</RouterLink>
        </div>
      </div>

      <div>
        <h4 class="footer-heading">اطلاعات تماس مسجد</h4>
        <div class="contact-list">
          <div class="contact-item">
            <MapPin :size="16" class="contact-ico" />
            <span>{{ appStore.settings?.contact?.address || 'مسجد جامع — پایگاه ندای مسجد' }}</span>
          </div>
          <div v-if="appStore.settings?.contact?.phone" class="contact-item">
            <Phone :size="16" class="contact-ico" />
            <span dir="ltr" class="tabular">{{ appStore.settings.contact.phone }}</span>
          </div>
          <div v-if="appStore.settings?.contact?.mobile" class="contact-item">
            <Smartphone :size="16" class="contact-ico" />
            <span dir="ltr" class="tabular">{{ appStore.settings.contact.mobile }}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="footer-bottom">
      <div class="container footer-bottom-inner">
        <span>{{ appStore.settings?.contact?.footer_text || 'تمامی حقوق متعلق به پایگاه فرهنگی ندای مسجد است.' }}</span>
        <a href="/admin/" class="admin-link">ورود به پنل مدیریت</a>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.site-footer {
  margin-top: 72px;
  background: var(--bg-card);
  border-top: 1px solid var(--border-color);
}

.footer-grid {
  padding-block: 48px 40px;
  display: grid;
  grid-template-columns: 1.5fr 1fr 1fr 1.2fr;
  gap: 32px;
}

@media (max-width: 920px) {
  .footer-grid {
    grid-template-columns: 1fr 1fr;
  }
}

@media (max-width: 580px) {
  .footer-grid {
    grid-template-columns: 1fr;
  }
}

.footer-brand {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.footer-logo {
  width: 46px;
  height: 46px;
  border-radius: 12px;
  object-fit: cover;
  border: 1px solid var(--border-color);
}

.footer-title {
  margin: 0;
  font-size: 1.1rem;
  font-weight: 800;
}

.footer-sub {
  font-size: 0.78rem;
  color: var(--text-muted);
}

.footer-desc {
  color: var(--text-muted);
  margin: 0 0 16px;
  font-size: 0.88rem;
  max-width: 38ch;
  line-height: 1.8;
}

.eitaa-link {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding: 7px 12px;
  border-radius: 10px;
  border: 1px solid var(--border-color);
  background: var(--bg-page);
  font-size: 0.83rem;
  font-weight: 700;
  transition: border-color 0.15s ease, color 0.15s ease;
}

.eitaa-link:hover {
  border-color: var(--primary);
  color: var(--primary);
}

.eitaa-img {
  width: 24px;
  height: 24px;
  border-radius: 6px;
  object-fit: cover;
  display: block;
}

.footer-heading {
  margin: 0 0 14px;
  font-size: 0.92rem;
  font-weight: 800;
  color: var(--text-main);
}

.footer-links {
  display: flex;
  flex-direction: column;
  gap: 9px;
  color: var(--text-muted);
  font-size: 0.87rem;
}

.footer-links a {
  transition: color 0.14s ease;
}

.footer-links a:hover {
  color: var(--primary);
}

.contact-list {
  display: flex;
  flex-direction: column;
  gap: 11px;
  color: var(--text-muted);
  font-size: 0.87rem;
}

.contact-item {
  display: flex;
  align-items: flex-start;
  gap: 9px;
}

.contact-ico {
  color: var(--primary);
  flex-shrink: 0;
  margin-top: 4px;
}

.footer-bottom {
  border-top: 1px solid var(--border-color);
  padding-block: 16px;
  font-size: 0.82rem;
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
  font-weight: 700;
}

.admin-link:hover {
  text-decoration: underline;
}
</style>
