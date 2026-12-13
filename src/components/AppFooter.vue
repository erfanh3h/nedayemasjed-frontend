<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowUp, ArrowUpLeft, Mail, MapPin, Phone, Smartphone } from 'lucide-vue-next'
import { appStore } from '../stores/appStore'

const contact = computed(() => appStore.settings?.contact)

const quickServices = [
  { label: 'آرشیو رسانه و سخنرانی', to: '/media' },
  { label: 'پرسش و پاسخ شرعی', to: '/qa' },
  { label: 'استخاره با قرآن', to: '/quran?tab=estekhareh' },
  { label: 'ختم جمعی قرآن', to: '/quran?tab=khatm' },
  // Hidden for now:
  // { label: 'شفافیت مالی و نذورات', to: '/transparency' },
  // { label: 'پیگیری کد و تماس', to: '/contact' },
]

function scrollToTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}
</script>

<template>
  <footer class="site-footer">
    <div class="container footer-main">
      <!-- Complementary Services -->
      <div class="footer-col">
        <h4 class="footer-heading">دسترسی سریع</h4>
        <nav class="footer-links-grid" aria-label="دسترسی سریع خدمات">
          <RouterLink v-for="item in quickServices" :key="item.to" :to="item.to" class="footer-link">
            <span>{{ item.label }}</span>
          </RouterLink>
        </nav>
      </div>

      <!-- Contact & Official Eitaa Channel -->
      <div class="footer-col">
        <h4 class="footer-heading">ارتباط با مسجد</h4>
        <div class="contact-block">
          <div class="contact-address">
            <MapPin :size="15" class="contact-ico" aria-hidden="true" />
            <span>{{ contact?.address || 'مسجد جامع — پایگاه ندای مسجد' }}</span>
          </div>

          <div class="contact-chips">
            <a v-if="contact?.phone" :href="`tel:${contact.phone}`" class="contact-chip">
              <Phone :size="14" class="contact-ico" aria-hidden="true" />
              <span dir="ltr" class="tabular">{{ contact.phone }}</span>
            </a>

            <a v-if="contact?.mobile" :href="`tel:${contact.mobile}`" class="contact-chip">
              <Smartphone :size="14" class="contact-ico" aria-hidden="true" />
              <span dir="ltr" class="tabular">{{ contact.mobile }}</span>
            </a>

            <a v-if="contact?.email" :href="`mailto:${contact.email}`" class="contact-chip">
              <Mail :size="14" class="contact-ico" aria-hidden="true" />
              <span dir="ltr">{{ contact.email }}</span>
            </a>

            <a
              v-if="contact?.eitaa_channel_url"
              :href="contact.eitaa_channel_url"
              target="_blank"
              rel="noopener noreferrer"
              class="eitaa-chip"
              aria-label="کانال رسمی ایتای مسجد"
            >
              <img src="/eitaa-icon.png" alt="ایتا" class="eitaa-img" loading="lazy" decoding="async" />
              <span>کانال رسمی ایتا</span>
              <ArrowUpLeft :size="13" class="eitaa-arrow" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </div>

    <div class="footer-bottom">
      <div class="container footer-bottom-inner">
        <span>{{ contact?.footer_text || 'تمامی حقوق متعلق به پایگاه فرهنگی ندای مسجد/ گروه فرهنگی تبلیغی امام سجاد علیه السلام می‌باشد.' }}</span>
        <button type="button" class="back-top-btn" aria-label="بازگشت به بالای صفحه" @click="scrollToTop">
          <span>بازگشت به بالا</span>
          <ArrowUp :size="14" aria-hidden="true" />
        </button>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.site-footer {
  margin-top: 52px;
  background: var(--bg-card);
  border-top: 1px solid var(--border-color);
}

.footer-main {
  padding-block: 30px 26px;
  display: grid;
  grid-template-columns: 1fr 1.15fr;
  gap: 28px 44px;
  align-items: start;
}

.footer-heading {
  margin: 0 0 12px;
  font-size: 0.86rem;
  font-weight: 800;
  color: var(--text-main);
}

.footer-links-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px 20px;
}

.footer-link {
  color: var(--text-muted);
  font-size: 0.85rem;
  font-weight: 500;
  line-height: 1.5;
  width: fit-content;
  transition: color 0.14s ease;
}

.footer-link:hover {
  color: var(--primary);
}

.contact-block {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.contact-address {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  color: var(--text-muted);
  font-size: 0.85rem;
  line-height: 1.65;
}

.contact-ico {
  color: var(--primary);
  flex-shrink: 0;
  margin-top: 3px;
}

.contact-chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.contact-chip {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 36px;
  padding: 5px 11px;
  border-radius: 9px;
  border: 1px solid var(--border-color);
  background: var(--bg-page);
  color: var(--text-main);
  font-size: 0.82rem;
  font-weight: 600;
  transition: border-color 0.15s ease, color 0.15s ease, background-color 0.15s ease;
}

.contact-chip .contact-ico {
  margin-top: 0;
}

.contact-chip:hover {
  border-color: var(--primary);
  color: var(--primary);
  background: var(--bg-subtle);
}

.eitaa-chip {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 36px;
  padding: 5px 12px;
  border-radius: 9px;
  border: 1px solid color-mix(in srgb, #ea580c 34%, var(--border-color));
  background: color-mix(in srgb, #ea580c 8%, var(--bg-page));
  color: #c2410c;
  font-size: 0.82rem;
  font-weight: 700;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

[data-theme='dark'] .eitaa-chip {
  color: #fb923c;
  border-color: rgba(251, 146, 60, 0.35);
  background: rgba(234, 88, 12, 0.12);
}

.eitaa-chip:hover {
  border-color: #ea580c;
  background: color-mix(in srgb, #ea580c 14%, var(--bg-page));
}

.eitaa-img {
  width: 19px;
  height: 19px;
  border-radius: 5px;
  object-fit: cover;
  display: block;
}

.eitaa-arrow {
  opacity: 0.75;
}

.footer-bottom {
  border-top: 1px solid var(--border-color);
  background: var(--bg-subtle);
  padding-block: 12px;
  font-size: 0.8rem;
  color: var(--text-muted);
}

.footer-bottom-inner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.back-top-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
  border-radius: 8px;
  border: 1px solid var(--border-color);
  background: var(--bg-card);
  color: var(--text-main);
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
  transition: border-color 0.15s ease, color 0.15s ease;
}

.back-top-btn:hover {
  border-color: var(--primary);
  color: var(--primary);
}

@media (max-width: 780px) {
  .site-footer {
    margin-top: 38px;
  }
  .footer-main {
    grid-template-columns: 1fr;
    padding-block: 24px 20px;
    gap: 22px;
  }
}

@media (max-width: 480px) {
  .footer-links-grid {
    gap: 9px 12px;
  }
  .contact-chips {
    display: grid;
    grid-template-columns: 1fr 1fr;
  }
  .contact-chip,
  .eitaa-chip {
    justify-content: center;
  }
  .eitaa-chip {
    grid-column: 1 / -1;
  }
  .footer-bottom-inner {
    justify-content: center;
    text-align: center;
  }
}
</style>
