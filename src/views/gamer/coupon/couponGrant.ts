import dayjs from 'dayjs'

import type { Coupon } from '@/api/gamer/coupon'
import type { UserCoupon } from '@/api/gamer/usercoupon'

export type CouponAudienceScope = 'specific' | 'all' | 'consumed' | 'unconsumed'
export type CouponTimeDimension = 'none' | 'register' | 'consume'
export type CouponTimeDirection = 'before' | 'after'

export interface CouponGrantFilter {
  audience: CouponAudienceScope
  selectedUserIds: number[]
  timeDimension: CouponTimeDimension
  timeDirection: CouponTimeDirection
  cutoffTime?: string
}

export interface GrantCandidateUser {
  id: number
  nickname?: string
  wealthVal?: number
  createTime?: string | number | Date
  createDate?: string | number | Date
  create_date?: string | number | Date
  customerStats?: { totalExpense?: number } | null
}

const ONE_DAY_MS = 24 * 60 * 60 * 1000
const COUPON_CODE_LENGTH = 10
const COUPON_CODE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'

export function generateSystemCouponCode(): string {
  let code = ''
  if (typeof crypto === 'object' && typeof crypto.getRandomValues === 'function') {
    const values = crypto.getRandomValues(new Uint8Array(COUPON_CODE_LENGTH))
    for (const value of values) {
      code += COUPON_CODE_CHARS[value % COUPON_CODE_CHARS.length]
    }
    return code
  }
  for (let i = 0; i < COUPON_CODE_LENGTH; i++) {
    code += COUPON_CODE_CHARS[Math.floor(Math.random() * COUPON_CODE_CHARS.length)]
  }
  return code
}

function parseTimestampMs(raw: unknown): number | null {
  if (raw == null || raw === '') return null
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw
  const parsed = dayjs(raw as string | Date)
  return parsed.isValid() ? parsed.valueOf() : null
}

function hasUserConsumed(user: GrantCandidateUser, consumedAtMap: ReadonlyMap<number, number>): boolean {
  if (consumedAtMap.has(user.id)) return true
  const expense = Number(user.wealthVal || user.customerStats?.totalExpense || 0)
  return Number.isFinite(expense) && expense > 0
}

export function filterEligibleUserIds(
  users: readonly GrantCandidateUser[],
  consumedAtMap: ReadonlyMap<number, number>,
  filter: CouponGrantFilter,
): number[] {
  if (filter.audience === 'specific') {
    return Array.from(
      new Set(filter.selectedUserIds.map(Number).filter(id => Number.isFinite(id) && id > 0)),
    )
  }

  const cutoffMs = filter.timeDimension !== 'none' ? parseTimestampMs(filter.cutoffTime) : null

  const matchedIds: number[] = []
  for (const user of users) {
    if (!user?.id) continue
    const consumed = hasUserConsumed(user, consumedAtMap)
    if (filter.audience === 'consumed' && !consumed) continue
    if (filter.audience === 'unconsumed' && consumed) continue

    if (filter.timeDimension !== 'none' && cutoffMs !== null) {
      const targetMs
        = filter.timeDimension === 'register'
          ? parseTimestampMs(user.createTime ?? user.createDate ?? user.create_date)
          : (consumedAtMap.get(user.id) ?? null)

      if (targetMs === null) continue
      if (filter.timeDirection === 'before' && targetMs > cutoffMs) continue
      if (filter.timeDirection === 'after' && targetMs < cutoffMs) continue
    }

    matchedIds.push(user.id)
  }

  return Array.from(new Set(matchedIds))
}

export function buildUserCouponGrantPayloads(params: {
  coupon: Coupon
  userIds: readonly number[]
  quantityPerUser: number
  nowMs?: number
  codeGenerator?: () => string
}): UserCoupon[] {
  const {
    coupon,
    userIds,
    quantityPerUser,
    nowMs = Date.now(),
    codeGenerator = generateSystemCouponCode,
  } = params

  const qty = Math.max(1, Math.min(50, Math.trunc(Number(quantityPerUser) || 1)))
  const validityDays = Math.max(1, Number(coupon.validityDays) || 30)
  const validUntil = nowMs + validityDays * ONE_DAY_MS

  const payloads: UserCoupon[] = []
  for (const userId of userIds) {
    for (let i = 0; i < qty; i++) {
      payloads.push({
        id: undefined as unknown as number,
        userId,
        couponId: coupon.id,
        couponCode: codeGenerator(),
        couponName: coupon.couponName,
        couponType: coupon.couponType,
        couponAmount: coupon.couponAmount,
        couponMinOrderAmount: Number(coupon.couponMinOrderAmount || 0),
        status: 0,
        receivedAt: nowMs,
        usedAt: undefined,
        bizId: 0,
        validUntil,
        sourceType: 10,
      })
    }
  }
  return payloads
}
