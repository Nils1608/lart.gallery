import { describe, expect, it } from 'vitest'

import { fitWall } from '@/components/room/Wall'

const phone = { w: 370, h: 700 }

describe('Skalierende Wand', () => {
  it('passt ein Werk, ist es ganz sichtbar, ohne Scrollen', () => {
    const f = fitWall([0.77], 0.04, phone, 0.5, false)
    expect(f.scroll).toBe(false)
    expect(f.w).toBeLessThanOrEqual(phone.w)
    expect(f.h).toBeLessThanOrEqual(phone.h)
  })
  it('breites Panorama: Wand wird größer und verschiebbar, Seitenverhältnis bleibt', () => {
    const f = fitWall([4.27], 0.04, phone, 0.5, false)
    expect(f.scroll).toBe(true)
    expect(f.h).toBeCloseTo(phone.h * 0.5)
    expect(f.w / f.h).toBeCloseTo(4.27)
  })
  it('Mindestgröße ist eine Einstellung', () => {
    expect(fitWall([4.27], 0.04, phone, 0.3, false).h).toBeCloseTo(phone.h * 0.3)
  })
  it('sehr hohes Werk am breiten Bildschirm wächst nach unten', () => {
    const f = fitWall([0.2], 0.04, { w: 1200, h: 700 }, 0.5, false)
    expect(f.scroll).toBe(true)
    expect(f.w).toBeCloseTo(600)
  })
  it('Gruppen wachsen immer horizontal', () => {
    const f = fitWall([0.8, 0.8, 0.8], 0.04, phone, 0.5, true)
    expect(f.scroll).toBe(true)
    expect(f.h).toBeLessThanOrEqual(phone.h)
    expect(f.w).toBeGreaterThan(phone.w)
  })
  it('Vergleich „erst ab 2:1": normales Querformat bleibt ganz sichtbar, Panorama wird verschiebbar', () => {
    expect(fitWall([1.5], 0.04, phone, 0.5, false, 2).scroll).toBe(false)
    expect(fitWall([4.27], 0.04, phone, 0.5, false, 2).scroll).toBe(true)
  })
  it('Vergleich „ein Drittel": 3:2 bleibt ganz sichtbar, 4:1 wird verschiebbar', () => {
    expect(fitWall([1.5], 0.04, phone, 1 / 3, false).scroll).toBe(false)
    expect(fitWall([4.27], 0.04, phone, 1 / 3, false).scroll).toBe(true)
  })
})
