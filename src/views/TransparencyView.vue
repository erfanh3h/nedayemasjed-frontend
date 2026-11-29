<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { CheckCircle2, Eye, Search, ShieldCheck, Wallet } from 'lucide-vue-next'
import ShareBar from '../components/ShareBar.vue'
import { PublicApi } from '../services/api'
import type { TransparencyItem, TransparencySummary } from '../types'
import { formatJalaliDate, formatNumberFa, formatToman } from '../utils/format'

defineOptions({ name: 'TransparencyView' })

const loading = ref(true)
const purpose = ref('')
const searchQuery = ref('')
const summary = ref<TransparencySummary>({
  total_paid_toman: 0,
  donations_total_toman: 0,
  events_total_toman: 0,
  total_transactions_count: 0,
})
const items = ref<TransparencyItem[]>([])

async function loadLedger() {
  loading.value = true
  try {
    const res = await PublicApi.getTransparency({
      purpose: purpose.value || undefined,
      q: searchQuery.value || undefined,
    })
    summary.value = res.summary
    items.value = res.items
  } finally {
    loading.value = false
  }
}

const filteredLabel = computed(() => {
  if (purpose.value === 'donation') return 'فقط نذورات و پویش‌ها'
  if (purpose.value === 'event') return 'فقط رویدادها'
  return 'همه تراکنش‌های تاییدشده'
})

onMounted(loadLedger)
</script>

<template>
  <div class="container section">
    <div class="card trans-hero">
      <div class="hero-top">
        <div>
          <span class="badge badge-success"><ShieldCheck :size="13" /> شفافیت مالی و مردمی ندای مسجد</span>
          <h1 style="margin: 10px 0 6px">کارنامه شفاف نذورات، پویش‌ها و واریزی‌های مسجد</h1>
          <p class="muted" style="max-width: 68ch; margin: 0">
            تمامی تراکنش‌های تاییدشده (درگاه مستقیم یا فیش کارت به کارت تاییدشده) جهت شفافیت کامل در اینجا منتشر می‌شود.
            اطلاعات خیرینی که گزینه «ناشناس» را انتخاب کرده‌اند و شماره موبایل افراد به صورت محرمانه محافظت می‌شود.
          </p>
        </div>
        <ShareBar title="شفافیت مالی و تاریخچه نذورات ندای مسجد" />
      </div>

      <div class="kpi-row">
        <div class="kpi-box">
          <span class="muted small">مجموع کل مبالغ تاییدشده</span>
          <strong>{{ formatToman(summary.total_paid_toman) }}</strong>
        </div>
        <div class="kpi-box">
          <span class="muted small">مجموع نذورات و پویش‌های خیریه</span>
          <strong>{{ formatToman(summary.donations_total_toman) }}</strong>
        </div>
        <div class="kpi-box">
          <span class="muted small">مجموع ثبت‌نام رویدادها و برنامه‌ها</span>
          <strong>{{ formatToman(summary.events_total_toman) }}</strong>
        </div>
        <div class="kpi-box">
          <span class="muted small">تعداد کل واریزی‌های تاییدشده</span>
          <strong>{{ formatNumberFa(summary.total_transactions_count) }} مورد</strong>
        </div>
      </div>
    </div>

    <div class="card filter-card">
      <div class="filter-pills">
        <button class="pill-btn" :class="{ active: purpose === '' }" @click="purpose = ''; loadLedger()">همه</button>
        <button class="pill-btn" :class="{ active: purpose === 'donation' }" @click="purpose = 'donation'; loadLedger()">نذورات و پویش‌ها</button>
        <button class="pill-btn" :class="{ active: purpose === 'event' }" @click="purpose = 'event'; loadLedger()">رویدادها و اردوها</button>
      </div>
      <form class="search-box" @submit.prevent="loadLedger">
        <input v-model="searchQuery" class="input" placeholder="جستجو با نام خیر، عنوان پویش یا کد پیگیری..." />
        <button type="submit" class="btn btn-primary btn-sm"><Search :size="15" /> جستجو</button>
      </form>
    </div>

    <div class="card">
      <div class="list-head">
        <h3 style="margin: 0"><Wallet :size="18" style="vertical-align: middle" /> {{ filteredLabel }} ({{ formatNumberFa(items.length) }})</h3>
        <span class="muted small"><Eye :size="14" style="vertical-align: middle" /> به‌روزرسانی آنی از سامانه مالی</span>
      </div>

      <div v-if="loading" class="skeleton" style="height: 220px" />
      <div v-else-if="items.length === 0" class="muted" style="padding: 20px 0">موردی مطابق فیلتر انتخابی یافت نشد.</div>
      <div v-else class="table-wrap">
        <table class="ledger-table">
          <thead>
            <tr>
              <th>شماره پیگیری</th>
              <th>نام خیر / پرداخت‌کننده</th>
              <th>موبایل</th>
              <th>موضوع مشارکت</th>
              <th>نوع</th>
              <th>روش</th>
              <th>مبلغ</th>
              <th>تاریخ و وضعیت</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in items" :key="row.id">
              <td dir="ltr"><code>{{ row.tracking_code }}</code></td>
              <td><strong>{{ row.display_name }}</strong></td>
              <td dir="ltr" class="muted">{{ row.masked_mobile }}</td>
              <td>{{ row.target_title }}</td>
              <td>
                <span class="badge" :class="row.purpose === 'donation' ? 'badge-accent' : ''">
                  {{ row.purpose === 'donation' ? 'نذر / پویش' : 'رویداد' }}
                </span>
              </td>
              <td>{{ row.method === 'cash' ? 'پرداخت نقدی در مسجد' : row.method === 'card_transfer' || row.method === 'card_to_card' ? 'کارت به کارت' : 'درگاه آنلاین' }}</td>
              <td><strong style="color: var(--primary)">{{ formatToman(row.amount_toman) }}</strong></td>
              <td>
                <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap">
                  <span class="badge badge-success"><CheckCircle2 :size="12" /> تاییدشده</span>
                  <span class="muted small">{{ formatJalaliDate(row.created_at) }}</span>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<style scoped>
.trans-hero {
  background: linear-gradient(135deg, color-mix(in srgb, var(--primary) 10%, var(--bg-card)), var(--bg-card));
  border: 1px solid color-mix(in srgb, var(--primary) 26%, var(--border-color));
  margin-bottom: 20px;
}
.hero-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  flex-wrap: wrap;
}
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 12px;
  margin-top: 20px;
}
.kpi-box {
  padding: 14px 16px;
  border-radius: 14px;
  background: var(--bg-subtle);
  border: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.kpi-box strong {
  font-size: 1.15rem;
  color: var(--primary);
}
.filter-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 20px;
}
.search-box {
  display: flex;
  gap: 8px;
  min-width: 280px;
  flex: 1;
  max-width: 440px;
}
.list-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}
.table-wrap { overflow-x: auto; }
.ledger-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.9rem;
}
.ledger-table th,
.ledger-table td {
  padding: 11px 10px;
  border-bottom: 1px solid var(--border-color);
  text-align: right;
  white-space: nowrap;
}
.ledger-table th {
  color: var(--text-muted);
  font-size: 0.82rem;
  font-weight: 700;
}
.muted { color: var(--text-muted); }
.small { font-size: 0.8rem; }
</style>
