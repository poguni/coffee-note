import { useEffect, useRef, useState } from 'react'

interface Drag {
  from: number
  to: number
  /** 잡은 뒤 움직인 거리 (화면이 스크롤된 만큼 더함) */
  dy: number
  /** 다른 줄이 비켜 줄 거리: 끄는 줄의 높이와 줄 사이 간격 */
  shift: number
}

/** 화면 위아래 이만큼 안에서는 저절로 스크롤합니다 (아래는 모바일 하단 메뉴 높이까지) */
const EDGE_TOP = 70
const EDGE_BOTTOM = 130
const SCROLL_STEP = 10

/**
 * 손잡이를 끌어 목록 순서를 바꿉니다 (마우스와 터치 모두).
 * 끄는 도중에 목록(listKey)이 바뀌면 그만둡니다.
 * 끄는 동안에는 줄을 그림으로만 옮기고, 손을 뗄 때 onMove(from, to)를 한 번 부릅니다.
 */
export function useDragOrder(listKey: string, onMove: (from: number, to: number) => void) {
  const listRef = useRef<HTMLUListElement>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const stop = useRef<(() => void) | null>(null)
  useEffect(() => () => stop.current?.(), [listKey])

  function start(e: React.PointerEvent<HTMLElement>, from: number) {
    if (e.button !== 0 || stop.current || !listRef.current) return
    e.preventDefault()
    const handle = e.currentTarget
    handle.focus()
    handle.setPointerCapture(e.pointerId)
    const rects = [...listRef.current.children].map((el) => el.getBoundingClientRect())
    const gap = rects.length > 1 ? rects[1].top - rects[0].bottom : 0
    const shift = rects[from].height + gap
    const startY = e.clientY
    const startScroll = window.scrollY
    let y = startY
    let to = from
    let frame = 0

    const update = () => {
      // 목록 밖으로는 나가지 않습니다 (문서가 늘어나 끝없이 스크롤되지 않게)
      const dy = Math.min(
        Math.max(y - startY + window.scrollY - startScroll, rects[0].top - rects[from].top),
        rects[rects.length - 1].bottom - rects[from].bottom,
      )
      const top = rects[from].top + dy
      const bottom = rects[from].bottom + dy
      // 끄는 줄의 가장자리가 다른 줄의 가운데를 지나면 자리를 바꿉니다
      to = from
      rects.forEach((r, i) => {
        const middle = (r.top + r.bottom) / 2
        if (i > from && bottom > middle) to = Math.max(to, i)
        if (i < from && top < middle) to = Math.min(to, i)
      })
      setDrag({ from, to, dy, shift })
    }
    const tick = () => {
      // 잡기만 했거나 반대쪽으로 끌면 스크롤하지 않습니다
      const step =
        y < EDGE_TOP && y < startY - 8
          ? -SCROLL_STEP
          : y > window.innerHeight - EDGE_BOTTOM && y > startY + 8
            ? SCROLL_STEP
            : 0
      const before = window.scrollY
      if (step) window.scrollBy(0, step)
      if (window.scrollY !== before) update()
      frame = requestAnimationFrame(tick)
    }
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return
      y = ev.clientY
      update()
    }
    const finish = (commit: boolean) => {
      cancelAnimationFrame(frame)
      handle.removeEventListener('pointermove', move)
      handle.removeEventListener('pointerup', up)
      handle.removeEventListener('pointercancel', lost)
      handle.removeEventListener('lostpointercapture', lost)
      window.removeEventListener('keydown', key)
      stop.current = null
      setDrag(null)
      if (commit && to !== from) onMove(from, to)
    }
    const up = (ev: PointerEvent) => ev.pointerId === e.pointerId && finish(true)
    const cancel = () => finish(false)
    const lost = (ev: PointerEvent) => ev.pointerId === e.pointerId && cancel()
    const key = (ev: KeyboardEvent) => ev.key === 'Escape' && cancel()
    handle.addEventListener('pointermove', move)
    handle.addEventListener('pointerup', up)
    handle.addEventListener('pointercancel', lost)
    handle.addEventListener('lostpointercapture', lost)
    window.addEventListener('keydown', key)
    stop.current = cancel
    frame = requestAnimationFrame(tick)
    setDrag({ from, to: from, dy: 0, shift })
  }

  /** 줄마다 옮겨 보일 거리(px). 옮기지 않으면 undefined */
  function offset(i: number): number | undefined {
    if (!drag) return undefined
    if (i === drag.from) return drag.dy
    if (i > drag.from && i <= drag.to) return -drag.shift
    if (i < drag.from && i >= drag.to) return drag.shift
    return undefined
  }

  return { listRef, start, offset, dragging: drag?.from ?? null }
}
