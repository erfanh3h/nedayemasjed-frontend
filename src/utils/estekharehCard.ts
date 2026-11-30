import type { EstekharehEntry, EstekharehLevel } from '../data/estekhareh'
import { toFaNum } from '../data/estekhareh'

interface TonePalette {
  bg: string
  border: string
  text: string
  badgeBg: string
  label: string
}

function paletteForLevel(level: EstekharehLevel): TonePalette {
  switch (level) {
    case 'very_good':
    case 'good':
      return {
        bg: '#ecfdf5',
        border: '#059669',
        text: '#065f46',
        badgeBg: '#047857',
        label: level === 'very_good' ? 'بسیار خوب' : 'خوب',
      }
    case 'neutral':
      return {
        bg: '#fffbeb',
        border: '#d97706',
        text: '#92400e',
        badgeBg: '#b45309',
        label: 'میانه / مشروط',
      }
    case 'bad':
    case 'very_bad':
      return {
        bg: '#fef2f2',
        border: '#dc2626',
        text: '#991b1b',
        badgeBg: '#b91c1c',
        label: level === 'very_bad' ? 'بسیار بد / ترک شود' : 'بد',
      }
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + r)
  ctx.lineTo(x + w, y + h - r)
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  ctx.lineTo(x + r, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean)
  if (!words.length) return []
  const lines: string[] = []
  let current = words[0]
  for (let i = 1; i < words.length; i++) {
    const test = `${current} ${words[i]}`
    if (ctx.measureText(test).width <= maxWidth) {
      current = test
    } else {
      lines.push(current)
      current = words[i]
      if (lines.length === maxLines - 1) {
        let rest = words.slice(i).join(' ')
        while (ctx.measureText(`${rest}…`).width > maxWidth && rest.length > 6) {
          rest = rest.slice(0, -1).trim()
        }
        lines.push(`${rest}…`)
        return lines
      }
    }
  }
  lines.push(current)
  return lines
}

export async function renderEstekharehCardBlob(entry: EstekharehEntry, niyyat = ''): Promise<Blob> {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await document.fonts.ready
    } catch {
      // fallback to available fonts
    }
  }

  const W = 1080
  const H = 1350
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas context unavailable')

  const tone = paletteForLevel(entry.level)
  ctx.direction = 'rtl'

  // Background parchment gradient
  const bgGrad = ctx.createLinearGradient(0, 0, W, H)
  bgGrad.addColorStop(0, '#fdfcf8')
  bgGrad.addColorStop(1, '#f3f7f5')
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, W, H)

  // Outer emerald & inner gold architectural frame
  drawRoundedRect(ctx, 28, 28, W - 56, H - 56, 28)
  ctx.strokeStyle = 'rgba(15, 118, 110, 0.28)'
  ctx.lineWidth = 3
  ctx.stroke()

  drawRoundedRect(ctx, 42, 42, W - 84, H - 84, 22)
  ctx.strokeStyle = 'rgba(180, 83, 9, 0.22)'
  ctx.lineWidth = 1.5
  ctx.stroke()

  // Top Header Strip
  ctx.textAlign = 'center'
  ctx.fillStyle = '#0f766e'
  ctx.font = '700 24px Vazirmatn, Tahoma, sans-serif'
  ctx.fillText('بسم الله الرحمن الرحیم', W / 2, 102)

  ctx.fillStyle = '#0f172a'
  ctx.font = '800 34px Vazirmatn, Tahoma, sans-serif'
  ctx.fillText('استخاره با قرآن کریم', W / 2, 148)

  ctx.fillStyle = '#64748b'
  ctx.font = '500 20px Vazirmatn, Tahoma, sans-serif'
  ctx.fillText('پایگاه فرهنگی ندای مسجد  •  مسجد امام سجاد علیه السلام', W / 2, 182)

  let y = 212

  // Verdict Banner
  const verdictH = niyyat.trim() ? 186 : 148
  drawRoundedRect(ctx, 72, y, W - 144, verdictH, 20)
  ctx.fillStyle = tone.bg
  ctx.fill()
  ctx.strokeStyle = tone.border
  ctx.lineWidth = 2.5
  ctx.stroke()

  // Verdict Badge Pill
  const badgeW = 190
  drawRoundedRect(ctx, W / 2 - badgeW / 2, y + 18, badgeW, 36, 18)
  ctx.fillStyle = tone.badgeBg
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.font = '700 18px Vazirmatn, Tahoma, sans-serif'
  ctx.fillText(tone.label, W / 2, y + 43)

  ctx.fillStyle = tone.text
  ctx.font = '800 32px Vazirmatn, Tahoma, sans-serif'
  ctx.fillText(entry.result, W / 2, y + 96)

  ctx.fillStyle = '#334155'
  ctx.font = '600 20px Vazirmatn, Tahoma, sans-serif'
  ctx.fillText(
    `سوره ${entry.surah} (آیه ${toFaNum(entry.ayah)})   •   صفحه ${toFaNum(entry.page)}   •   جزء ${toFaNum(entry.juz)}`,
    W / 2,
    y + 132,
  )

  if (niyyat.trim()) {
    ctx.fillStyle = '#475569'
    ctx.font = '500 18px Vazirmatn, Tahoma, sans-serif'
    const niyyatShort = niyyat.trim().length > 64 ? `${niyyat.trim().slice(0, 64)}…` : niyyat.trim()
    ctx.fillText(`نیت: ${niyyatShort}`, W / 2, y + 168)
  }

  y += verdictH + 22

  // Quranic Ayah Card
  ctx.font = '700 30px Amiri, "Vazirmatn", serif'
  const arLines = wrapLines(ctx, entry.arabic, W - 210, 4)
  ctx.font = '500 21px Vazirmatn, Tahoma, sans-serif'
  const faLines = wrapLines(ctx, entry.translation, W - 210, 3)

  const ayahH = 44 + arLines.length * 46 + 18 + faLines.length * 34 + 26
  drawRoundedRect(ctx, 72, y, W - 144, ayahH, 20)
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.1)'
  ctx.lineWidth = 1.5
  ctx.stroke()

  let ay = y + 52
  ctx.textAlign = 'center'
  ctx.fillStyle = '#0f172a'
  ctx.font = '700 30px Amiri, "Vazirmatn", serif'
  for (const line of arLines) {
    ctx.fillText(line, W / 2, ay)
    ay += 46
  }
  ay += 10
  ctx.fillStyle = '#475569'
  ctx.font = '500 21px Vazirmatn, Tahoma, sans-serif'
  for (const line of faLines) {
    ctx.fillText(line, W / 2, ay)
    ay += 34
  }

  y += ayahH + 22

  // Three Interpretation Cards (General, Marriage, Business)
  const sections: Array<{ title: string; text: string; accent: string }> = [
    { title: 'نتیجه کلی', text: entry.general, accent: '#0f766e' },
    { title: 'نتیجه ازدواج', text: entry.marriage, accent: '#b45309' },
    { title: 'نتیجه معامله و کار', text: entry.business, accent: '#0369a1' },
  ]

  const availH = H - 140 - y
  const cardGap = 16
  const cardH = Math.max(124, Math.floor((availH - cardGap * 2) / 3))

  for (const sec of sections) {
    drawRoundedRect(ctx, 72, y, W - 144, cardH, 18)
    ctx.fillStyle = '#ffffff'
    ctx.fill()
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.09)'
    ctx.lineWidth = 1.5
    ctx.stroke()

    // Accent right bar
    drawRoundedRect(ctx, W - 84, y + 18, 6, cardH - 36, 3)
    ctx.fillStyle = sec.accent
    ctx.fill()

    ctx.textAlign = 'right'
    ctx.fillStyle = sec.accent
    ctx.font = '800 22px Vazirmatn, Tahoma, sans-serif'
    ctx.fillText(sec.title, W - 104, y + 40)

    ctx.fillStyle = '#1e293b'
    ctx.font = '500 20px Vazirmatn, Tahoma, sans-serif'
    const maxBodyLines = cardH > 150 ? 3 : 2
    const bodyLines = wrapLines(ctx, sec.text, W - 210, maxBodyLines)
    let by = y + 76
    for (const line of bodyLines) {
      ctx.fillText(line, W - 104, by)
      by += 32
    }

    y += cardH + cardGap
  }

  // Footer (RTL title + clean LTR link)
  ctx.textAlign = 'center'
  ctx.direction = 'rtl'
  ctx.fillStyle = '#0f766e'
  ctx.font = '700 19px Vazirmatn, Tahoma, sans-serif'
  ctx.fillText('ندای مسجد • مسجد امام سجاد علیه السلام', W / 2, H - 84)
  ctx.direction = 'ltr'
  ctx.fillStyle = '#64748b'
  ctx.font = '600 16px Vazirmatn, Tahoma, sans-serif'
  const host = typeof window !== 'undefined' ? window.location.host : 'nedayemasjed.ir'
  ctx.fillText(`${host}/quran?tab=estekhareh&page=${entry.page}`, W / 2, H - 56)
  ctx.direction = 'rtl'

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob)
        else reject(new Error('تولید تصویر استخاره ناموفق بود.'))
      },
      'image/png',
      0.95,
    )
  })
}
