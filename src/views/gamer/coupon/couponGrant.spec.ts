import { describe, expect, it } from 'vitest'

import type { Coupon } from '@/api/gamer/coupon'

import {
  buildUserCouponGrantPayloads,
  filterEligibleUserIds,
} from './couponGrant'

const sampleUsers = [
  { id: 101, nickname: '老客A', createTime: '2026-01-10 10:00:00', wealthVal: 5000 },
  { id: 102, nickname: '老客B', createTime: '2026-03-15 12:00:00', wealthVal: 0 },
  { id: 103, nickname: '新客C', createTime: '2026-04-20 09:30:00', wealthVal: 0 },
  { id: 104, nickname: '沉睡新客D', createTime: '2026-01-05 08:00:00', wealthVal: 0 },
]

// 101 最近消费于 2026-02-01，102 最近消费于 2026-04-10（例如陪玩单已支付但财富值尚未同步）
const consumedAtMap = new Map<number, number>([
  [101, new Date('2026-02-01T12:00:00Z').getTime()],
  [102, new Date('2026-04-10T12:00:00Z').getTime()],
])

describe('couponGrant 分群筛选与发券载荷构建', () => {
  it('指定用户模式按去重后的用户 ID 原样返回，不受全量列表限制', () => {
    expect(
      filterEligibleUserIds(sampleUsers, consumedAtMap, {
        audience: 'specific',
        selectedUserIds: [208, 101, 208],
        timeDimension: 'none',
        timeDirection: 'after',
      }),
    ).toEqual([208, 101])
  })

  it('区分全部用户、消费过的用户与没有消费过的用户', () => {
    expect(
      filterEligibleUserIds(sampleUsers, consumedAtMap, {
        audience: 'all',
        selectedUserIds: [],
        timeDimension: 'none',
        timeDirection: 'after',
      }),
    ).toEqual([101, 102, 103, 104])

    expect(
      filterEligibleUserIds(sampleUsers, consumedAtMap, {
        audience: 'consumed',
        selectedUserIds: [],
        timeDimension: 'none',
        timeDirection: 'after',
      }),
    ).toEqual([101, 102])

    expect(
      filterEligibleUserIds(sampleUsers, consumedAtMap, {
        audience: 'unconsumed',
        selectedUserIds: [],
        timeDimension: 'none',
        timeDirection: 'after',
      }),
    ).toEqual([103, 104])
  })

  it('支持按注册时间或最近消费时间的「之前 / 之后」精准过滤人群', () => {
    // 未消费且在 2026-02-01 之前注册的沉睡新客 -> 只有 104
    expect(
      filterEligibleUserIds(sampleUsers, consumedAtMap, {
        audience: 'unconsumed',
        selectedUserIds: [],
        timeDimension: 'register',
        timeDirection: 'before',
        cutoffTime: '2026-02-01 00:00:00',
      }),
    ).toEqual([104])

    // 消费过且最近消费时间在 2026-03-01T00:00:00Z 之后的活跃老客 -> 只有 102
    expect(
      filterEligibleUserIds(sampleUsers, consumedAtMap, {
        audience: 'consumed',
        selectedUserIds: [],
        timeDimension: 'consume',
        timeDirection: 'after',
        cutoffTime: '2026-03-01T00:00:00Z',
      }),
    ).toEqual([102])
  })

  it('按每人张数生成完整系统发券快照载荷，保持分单位与有效期计算准确', () => {
    const coupon: Coupon = {
      id: 9,
      couponName: '满100减20开黑券',
      couponType: 1,
      couponAmount: 2000,
      couponMinOrderAmount: 10000,
      validityDays: 7,
      couponDesc: '全场通用',
      indexGet: true,
      maxIndexGet: 1,
    }
    const fixedNow = 1767225600000
    let seq = 0
    const payloads = buildUserCouponGrantPayloads({
      coupon,
      userIds: [101, 103],
      quantityPerUser: 2,
      nowMs: fixedNow,
      codeGenerator: () => `CODE00000${++seq}`,
    })

    expect(payloads).toHaveLength(4)
    expect(payloads.map(item => item.userId)).toEqual([101, 101, 103, 103])
    expect(payloads.map(item => item.couponCode)).toEqual([
      'CODE000001',
      'CODE000002',
      'CODE000003',
      'CODE000004',
    ])
    expect(payloads[0]).toMatchObject({
      userId: 101,
      couponId: 9,
      couponName: '满100减20开黑券',
      couponType: 1,
      couponAmount: 2000,
      couponMinOrderAmount: 10000,
      status: 0,
      sourceType: 10,
      bizId: 0,
      receivedAt: fixedNow,
      validUntil: fixedNow + 7 * 24 * 60 * 60 * 1000,
    })
  })
})
