import { servedLabel } from '../../content/drinks'
import { flavorColor, flavorGroupOf, FLAVOR_GROUPS } from '../../content/flavors'
import { PROCESSES, ROAST_LEVELS } from '../../content/options'
import { shortDate } from '../../lib/dates'
import { beanState, formatStars, MAX_STARS, scoreWord, type Stars } from '../../lib/score'
import type { Cafe, DrinkRecord } from '../record/types'
import type { Recap } from '../taste/recap'
import { wrapLines } from './text'

/** 공유 카드 이미지 (PRD A-06). 캔버스에 지금 테마의 색과 글꼴로 그립니다 */
export type CardContent = { kind: 'drink'; record: DrinkRecord } | { kind: 'recap'; recap: Recap }

/** 세로 4:5 */
export const CARD_WIDTH = 1080
export const CARD_HEIGHT = 1350
const EDGE = 36
const PAD = 88
const INNER = CARD_WIDTH - PAD * 2
/** 연한 향미 색 위의 글자는 어느 테마에서나 어둡게 (향미 칩과 같음) */
const CHIP_INK = '#2a1c14'
/** 원두 가운데 골 (BeanIcon의 경로) */
const CREASE = 'M8.5 6.5 C13 9.5 10.5 14 15.5 17.5'

const cafeName = (c: Cafe) => (c.name_alias ? `${c.name} (${c.name_alias})` : c.name)
const cafePlace = (c: Cafe) =>
  [c.city, c.district].filter(Boolean).join(' ') || (c.country === 'JP' ? '일본' : '한국')

/** 로스터리 · 산지 · 가공 방식 · 로스팅 (적은 것만) */
function beanLine({ bean }: DrinkRecord): string {
  if (!bean) return ''
  const process = PROCESSES.find((p) => p.id === bean.process && p.id !== 'other')?.label
  const roast = ROAST_LEVELS.find((l) => l.id === bean.roast_level)?.label
  return [
    bean.roaster,
    bean.name,
    [bean.origin_country, bean.origin_region].filter(Boolean).join(' '),
    process,
    roast && `${roast} 로스팅`,
  ]
    .filter(Boolean)
    .join(' · ')
}

/** 카드에 들어가는 글 (이미지의 대체 글로도 씁니다) */
export function cardTexts(content: CardContent) {
  if (content.kind === 'drink') {
    const { record: r } = content
    const served = servedLabel(r.drinkType, r.brewMethod)
    return {
      eyebrow: shortDate(r.visitedAt),
      title: served && !r.name.includes(served) ? `${r.name} · ${served}` : r.name,
      bean: beanLine(r),
      cafe: `${cafeName(r.cafe)} · ${cafePlace(r.cafe)}`,
      flavors: r.flavorTags.slice(0, 4).map((tag) => ({
        label: flavorGroupOf(tag) ? tag.slice(tag.indexOf(' · ') + 3) : tag,
        color: flavorColor(tag),
      })),
    }
  }
  const { recap } = content
  return {
    eyebrow: '커피 결산',
    title: `${recap.year}년의 커피`,
    bean: '',
    cafe: '',
    flavors: recap.flavors.map(({ label }) => ({
      label,
      color: FLAVOR_GROUPS.find((g) => g.label === label)?.color ?? flavorColor(label),
    })),
  }
}

const recapStats = (r: Recap): [string, string][] => [
  ['기록한 잔', `${r.drinks}잔`],
  ['다녀온 매장', `${r.cafes}곳`],
  ['평균 점수', r.avgStars?.toFixed(1) ?? '–'],
]

/** 결산 카드의 제목·내용·덧붙임 */
function recapRows(r: Recap): { label: string; value: string; sub: string }[] {
  const best = r.topDrinks[0]
  return [
    {
      label: '올해의 커피',
      value: best.name,
      sub: `${cafeName(best.cafe)} · ${formatStars(best.stars)}점`,
    },
    {
      label: '올해의 카페',
      value: cafeName(r.topCafe.cafe),
      sub: `${cafePlace(r.topCafe.cafe)} · ${r.topCafe.visits}번 방문`,
    },
    {
      label: '다녀온 도시',
      value: r.cities.map((c) => c.label).join(', '),
      sub: [r.visits.kr && `한국 ${r.visits.kr}번`, r.visits.jp && `일본 ${r.visits.jp}번`]
        .filter(Boolean)
        .join(' · '),
    },
  ]
}

/** 화면 낭독기용 카드 설명 */
export function cardAlt(content: CardContent): string {
  const t = cardTexts(content)
  const flavors = t.flavors.map((f) => f.label).join(', ')
  const parts =
    content.kind === 'drink'
      ? [t.title, t.cafe, t.eyebrow, `${formatStars(content.record.stars)}점`, t.bean]
      : [
          t.title,
          ...recapStats(content.recap).map((s) => s.join(' ')),
          ...recapRows(content.recap).map((r) => `${r.label} ${r.value}, ${r.sub}`),
        ]
  return ['공유 카드', ...parts, flavors && `향미 ${flavors}`].filter(Boolean).join('. ')
}

export function cardFileName(content: CardContent): string {
  return content.kind === 'drink'
    ? `coffee-note-${content.record.visitedAt}.jpg`
    : `coffee-note-${content.recap.year}.jpg`
}

// ───────── 그리기 ─────────

const token = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(`--cn-${name}`).trim()

/** 카드에 쓸 글꼴 조각(한글·일본어)을 먼저 받습니다. 3초 안에 못 받으면 기기 글꼴로 그립니다 */
async function loadFonts(fonts: string[], text: string) {
  await Promise.race([
    Promise.allSettled(fonts.map((f) => document.fonts.load(f, text))),
    new Promise((resolve) => setTimeout(resolve, 3000)),
  ])
}

class Painter {
  readonly ctx: CanvasRenderingContext2D
  readonly display = token('font-display')
  readonly body = token('font-body')
  readonly ink = token('ink')
  readonly muted = token('ink-muted')
  readonly accent = token('accent-text')
  readonly line = token('line')
  readonly surface = token('surface')
  /** 테마의 모서리 둥글기 (브루 랩은 0) */
  readonly radius = (parseFloat(token('radius-md')) || 0) * 2

  constructor(ctx: CanvasRenderingContext2D) {
    this.ctx = ctx
  }

  box(x: number, y: number, w: number, h: number, r = this.radius) {
    this.ctx.beginPath()
    this.ctx.roundRect(x, y, w, h, r)
  }

  /** 위쪽이 y인 글. 그린 다음의 y를 돌려줍니다 */
  text(
    text: string,
    y: number,
    opts: {
      size: number
      color?: string
      font?: string
      bold?: boolean
      lines?: number
      x?: number
      width?: number
      center?: boolean
    },
  ): number {
    const { size, color = this.ink, font = this.body, bold, lines = 1 } = opts
    const { x = PAD, width = INNER, center } = opts
    const { ctx } = this
    ctx.font = `${bold ? '700 ' : ''}${size}px ${font}`
    ctx.fillStyle = color
    ctx.textAlign = center ? 'center' : 'left'
    const step = Math.round(size * 1.35)
    for (const row of wrapLines(text, width, lines, (s) => ctx.measureText(s).width)) {
      ctx.fillText(row, center ? x + width / 2 : x, y + size)
      y += step
    }
    return y
  }

  /** 향미 칩 한 줄. 긴 이름은 …로 줄이고, 자리가 없는 칩은 건너뜁니다 */
  chips(chips: { label: string; color: string }[], y: number) {
    const { ctx } = this
    ctx.font = `700 32px ${this.body}`
    ctx.textAlign = 'left'
    let x = PAD
    for (const chip of chips) {
      const { color } = chip
      const [label] = wrapLines(chip.label, 240, 1, (s) => ctx.measureText(s).width)
      const w = ctx.measureText(label).width + 52
      if (x + w > PAD + INNER) continue
      ctx.fillStyle = color
      this.box(x, y, w, 60, this.radius ? 30 : 0)
      ctx.fill()
      ctx.fillStyle = CHIP_INK
      ctx.fillText(label, x + 26, y + 42)
      x += w + 14
    }
  }

  /** 사진 없는 카드의 빈자리를 채우는 연한 원두 그림 */
  ornament(x: number, y: number, size: number) {
    const { ctx } = this
    ctx.save()
    ctx.globalAlpha = 0.16
    ctx.translate(x, y)
    ctx.scale(size / 24, size / 24)
    ctx.beginPath()
    ctx.ellipse(12, 12, 7, 10, (35 * Math.PI) / 180, 0, Math.PI * 2)
    ctx.fillStyle = token('rating-on')
    ctx.fill()
    ctx.strokeStyle = this.surface
    ctx.lineWidth = 0.9
    ctx.globalAlpha = 1
    ctx.stroke(new Path2D(CREASE))
    ctx.restore()
  }

  /** 원두 5개 (BeanIcon과 같은 모양) */
  beans(stars: Stars, x: number, y: number, size: number) {
    const { ctx } = this
    for (let i = 1; i <= MAX_STARS; i++) {
      const state = beanState(stars, i)
      ctx.save()
      ctx.translate(x + (i - 1) * size * 1.05, y)
      ctx.scale(size / 24, size / 24)
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.ellipse(12, 12, 7, 10, (35 * Math.PI) / 180, 0, Math.PI * 2)
      ctx.fillStyle =
        state === 'full'
          ? token('rating-on')
          : state === 'half'
            ? token('rating-half')
            : token('surface-2')
      ctx.fill()
      ctx.strokeStyle = this.ink
      ctx.stroke()
      ctx.strokeStyle = state === 'off' ? this.line : this.surface
      ctx.stroke(new Path2D(CREASE))
      ctx.restore()
    }
  }

  /** 바탕, 테두리 안의 종이, 아래쪽 앱 이름 */
  frame() {
    const { ctx } = this
    ctx.fillStyle = token('bg')
    ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT)
    this.box(EDGE, EDGE, CARD_WIDTH - EDGE * 2, CARD_HEIGHT - EDGE * 2)
    ctx.fillStyle = this.surface
    ctx.fill()
    ctx.strokeStyle = document.documentElement.dataset.theme === 'kissaten' ? this.line : this.ink
    ctx.lineWidth = 4
    ctx.stroke()
    ctx.beginPath()
    ctx.setLineDash([10, 10])
    ctx.moveTo(PAD, 1232)
    ctx.lineTo(PAD + INNER, 1232)
    ctx.strokeStyle = this.line
    ctx.lineWidth = 3
    ctx.stroke()
    ctx.setLineDash([])
    this.text('커피 노트', 1246, { size: 30, bold: true, font: this.display, width: 300 })
    ctx.textAlign = 'right'
    ctx.font = `26px ${this.body}`
    ctx.fillStyle = this.muted
    ctx.fillText('COFFEE NOTE', PAD + INNER, 1274)
  }

  /** 칸을 가득 채우게 가운데를 잘라 그린 사진 */
  photo(image: ImageBitmap, y: number, h: number) {
    const { ctx } = this
    const scale = Math.max(INNER / image.width, h / image.height)
    const [w, tall] = [image.width * scale, image.height * scale]
    ctx.save()
    this.box(PAD, y, INNER, h)
    ctx.clip()
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(image, PAD + (INNER - w) / 2, y + (h - tall) / 2, w, tall)
    ctx.restore()
  }
}

function drawDrink(p: Painter, record: DrinkRecord, photo: ImageBitmap | null) {
  const t = cardTexts({ kind: 'drink', record })
  if (photo) p.photo(photo, PAD, 530)
  else p.ornament(PAD + INNER - 500, 430, 520)
  let y = photo ? 652 : 110
  y = p.text(t.eyebrow, y, { size: 30, bold: true, color: p.accent }) + 6
  y = p.text(t.title, y, {
    size: photo ? 58 : 84,
    bold: true,
    font: p.display,
    lines: photo ? 2 : 3,
  })
  y = p.text(t.cafe, y + 12, { size: photo ? 34 : 40, lines: photo ? 1 : 2 })
  p.text(t.bean, y + 6, { size: photo ? 30 : 36, lines: photo ? 1 : 2, color: p.muted })

  const word = scoreWord(record.stars)
  if (photo) {
    p.text(formatStars(record.stars), 1010, { size: 92, bold: true, font: p.display, width: 190 })
    p.beans(record.stars, PAD + 200, 1030, 66)
    p.text(word, 1040, { size: 36, bold: true, color: p.accent, x: PAD + 570, width: INNER - 570 })
  } else {
    p.text(formatStars(record.stars), 690, { size: 200, bold: true, font: p.display })
    p.beans(record.stars, PAD, 950, 100)
    p.text(word, 975, { size: 44, bold: true, color: p.accent, x: PAD + 560, width: INNER - 560 })
  }
  p.chips(t.flavors, 1146)
}

function drawRecap(p: Painter, recap: Recap) {
  const t = cardTexts({ kind: 'recap', recap })
  let y = p.text(t.eyebrow, 90, { size: 34, bold: true, color: p.accent })
  p.text(t.title, y + 4, { size: 88, bold: true, font: p.display })

  const gap = 20
  const w = (INNER - gap * 2) / 3
  recapStats(recap).forEach(([label, value], i) => {
    const x = PAD + i * (w + gap)
    p.box(x, 290, w, 160)
    p.ctx.fillStyle = token('surface-2')
    p.ctx.fill()
    p.ctx.strokeStyle = p.line
    p.ctx.lineWidth = 3
    p.ctx.stroke()
    p.text(label, 308, { size: 28, color: p.muted, x, width: w, center: true })
    p.text(value, 352, { size: 60, bold: true, font: p.display, x, width: w - 8, center: true })
  })

  y = 492
  for (const row of recapRows(recap)) {
    p.text(row.label, y, { size: 28, bold: true, color: p.accent })
    p.text(row.value, y + 38, { size: 50, bold: true, font: p.display })
    p.text(row.sub, y + 104, { size: 32, color: p.muted })
    y += 186
  }
  if (t.flavors.length > 0) {
    p.text('자주 고른 향미', y, { size: 28, bold: true, color: p.accent })
    p.chips(t.flavors, y + 46)
  }
}

/** 카드에 그리는 모든 글자: 글꼴은 글자 조각별로 받으므로 빠진 글자가 없게 합니다 */
function drawnText(content: CardContent): string {
  const word = content.kind === 'drink' ? scoreWord(content.record.stars) : ''
  const { eyebrow } = cardTexts(content)
  return `${cardAlt(content)} ${eyebrow} ${word} 커피 노트 COFFEE NOTE 자주 고른 향미 .,·…()0123456789`
}

/**
 * 카드를 그려 JPEG로 만듭니다. 캔버스로 새로 그리므로 사진의 촬영 위치·시각은 파일에 남지 않습니다.
 * photo는 다 쓴 뒤 닫습니다
 */
export async function renderCard(content: CardContent, photo: ImageBitmap | null): Promise<Blob> {
  try {
    const canvas = document.createElement('canvas')
    canvas.width = CARD_WIDTH
    canvas.height = CARD_HEIGHT
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('캔버스를 쓸 수 없어요')
    const p = new Painter(ctx)
    await loadFonts(
      [`700 40px ${p.display}`, `700 40px ${p.body}`, `40px ${p.body}`],
      drawnText(content),
    )
    p.frame()
    if (content.kind === 'drink') drawDrink(p, content.record, photo)
    else drawRecap(p, content.recap)
    // toBlob은 브라우저가 한가할 때까지 미뤄져 몇 초씩 걸리기도 해서(Chrome), 바로 만드는 toDataURL을 씁니다
    const blob = await (await fetch(canvas.toDataURL('image/jpeg', 0.92))).blob()
    if (blob.type !== 'image/jpeg') throw new Error('이미지를 만들지 못했어요')
    return blob
  } finally {
    photo?.close()
  }
}
