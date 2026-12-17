import dayjs from 'dayjs'

import type { AccOrder } from '@/api/gamer/accorder'
import type { ServiceOrder, ServiceOrderAcceptorView } from '@/api/gamer/serviceorder'
import { fenToYuan } from '@/utils'

export type OrderType = 'fighter' | 'companion'
export type OrderRecord = Omit<AccOrder | ServiceOrder, 'acceptorList'> & {
  acceptorList?: ServiceOrderAcceptorView[]
} & Record<string, any>
export type OrderAction
  = | 'edit'
    | 'remark'
    | 'assign'
    | 'transfer'
    | 'chat'
    | 'sms'
    | 'complete'
    | 'rejectComplete'
    | 'compensation'
    | 'review'
    | 'refund'
    | 'cancel'
    | 'voucher'
    | 'delete'
export type TagType = 'primary' | 'success' | 'warning' | 'danger' | 'info'

export const orderTypes = [
  { value: 'fighter' as const, label: '打手订单' },
  { value: 'companion' as const, label: '陪玩订单' },
]
export const orderStatuses = [
  { value: 0, label: '待支付' },
  { value: 1, label: '进行中' },
  { value: 2, label: '已完成' },
  { value: 3, label: '已取消' },
  { value: 4, label: '退款中' },
  { value: 5, label: '已退款' },
  { value: 6, label: '存单中' },
]
export const payStatuses = [
  { value: 0, label: '未支付' },
  { value: 1, label: '已支付' },
  { value: 2, label: '已退款' },
]

export function orderStatus(row: OrderRecord): { text: string, type: TagType } {
  if (row.orderStatus === 1 && row.acceptorStatus === 0) return { text: '待接单', type: 'warning' }
  if (row.orderStatus === 1 && row.acceptorStatus === 1)
    return { text: '已接单', type: 'primary' }
  const types: TagType[] = ['info', 'primary', 'success', 'info', 'danger', 'warning']
  return {
    text: orderStatuses.find(item => item.value === row.orderStatus)?.label || '未知状态',
    type: types[row.orderStatus ?? -1] || 'info',
  }
}

export function payChannel(row: OrderRecord): { text: string, type: TagType } {
  const channels: Record<string, { text: string, type: TagType }> = {
    wx_virtual: { text: '虚拟支付', type: 'warning' },
    wx_lite: { text: 'JSAPI', type: 'success' },
    wx_pub: { text: 'JSAPI', type: 'success' },
    wallet: { text: '钱包支付', type: 'primary' },
  }
  const channel = channels[row.payChannelCode] || {
    text: row.payChannelCode || '未支付',
    type: 'info' as const,
  }
  return { ...channel, text: row.payChannelDisplay || channel.text }
}

export function orderMoney(value: unknown) {
  return value == null || value === '' ? '—' : `¥${fenToYuan(Number(value))}`
}

export function isOrderCompensationEditable(row: OrderRecord | undefined, type: OrderType): boolean {
  return type === 'fighter'
    && !!row
    && row.canManageOrder !== false
    && Number(row.payStatus) === 1
    && [1, 4, 6].includes(Number(row.orderStatus ?? -1))
    && Number(row.compensationStatus || 0) === 0
}

// 使用下单时保存的金额快照，避免商品当前配置影响历史订单。
export function orderPricing(row: OrderRecord, type: OrderType) {
  const count = type === 'companion' ? row.productDuration : row.productCount
  if (!String(row.gameRegion || '').trim()
    || [row.productPrice, row.totalAmount, count].some(value => value == null || value === '')) {
    return undefined
  }
  const baseUnitPrice = Number(row.productPrice)
  const total = Number(row.totalAmount)
  const quantity = Number(count) / (type === 'companion' ? 60 : 1)
  if (![baseUnitPrice, total, quantity].every(Number.isFinite)
    || baseUnitPrice < 0 || total < 0 || quantity <= 0) {
    return undefined
  }
  // 后端 FeeUtils.yuanToFen 截断到分，陪玩按相同规则还原基础小计。
  const baseAmount = Math.trunc(baseUnitPrice * quantity)
  const specAmount = type === 'fighter' ? Number(row.productSpecExtraPrice || 0) * quantity : 0
  if (!Number.isFinite(specAmount) || specAmount < 0) return undefined
  const regionAmount = total - baseAmount - specAmount
  if (regionAmount < 0) return undefined
  return { unitPrice: Math.round(total / quantity), baseAmount, regionAmount, specAmount }
}

export function orderTime(value: any) {
  return value && dayjs(value).isValid()
    ? dayjs(value).format('YYYY-MM-DD HH:mm:ss')
    : '—'
}

export function orderGameCard(value: unknown): { key: string, value: string }[] {
  let card = value
  if (typeof card === 'string') {
    try {
      card = JSON.parse(card)
    }
    catch {
      return []
    }
  }
  if (!card || typeof card !== 'object') return []
  return Object.entries(card).map(([key, item]) => ({
    key,
    value: item == null ? '—' : typeof item === 'object' ? JSON.stringify(item) : String(item),
  }))
}

export function orderPrizes(value: unknown): { prizeTitle?: string, prizeCover?: string }[] {
  function parse(input: unknown): unknown {
    if (typeof input !== 'string') return input
    try {
      return JSON.parse(input)
    }
    catch {
      return null
    }
  }
  const parsed = parse(value)
  return (Array.isArray(parsed) ? parsed : parsed ? [parsed] : []).flatMap((item) => {
    const prize = parse(item)
    if (!prize || typeof prize !== 'object') return []
    const { prizeTitle, prizeCover } = prize as Record<string, unknown>
    if (typeof prizeTitle !== 'string' && typeof prizeCover !== 'string') return []
    return [{
      prizeTitle: typeof prizeTitle === 'string' ? prizeTitle : undefined,
      prizeCover: typeof prizeCover === 'string' ? prizeCover : undefined,
    }]
  })
}

export function acceptorStatus(row: OrderRecord): { text: string, type: TagType } {
  if (Number(row.acceptorStatus) === 0 && row.acceptorStatus != null) return { text: '待接单', type: 'warning' }
  if (Number(row.acceptorStatus) === 1) return { text: '已接单', type: 'success' }
  return { text: '—', type: 'info' }
}

export function isOrderRefunded(row: OrderRecord): boolean {
  // refundAmount 在申请时就会写入，只有订单、支付或渠道退款成功状态才能证明已退款。
  return Number(row.orderStatus) === 5 || Number(row.payStatus) === 2 || Number(row.refundStatus) === 10
}

export function orderRefundedAmount(row: OrderRecord) {
  return isOrderRefunded(row) ? row.refundAmount : 0
}

export function refundStatus(row: OrderRecord): { text: string, type: TagType } {
  if (isOrderRefunded(row)) return { text: '已退款', type: 'warning' }
  if (Number(row.refundAuditStatus) === 2) return { text: '审核拒绝', type: 'danger' }
  if (Number(row.refundStatus) === 20) return { text: '退款失败', type: 'danger' }
  if (Number(row.orderStatus) === 4 || Number(row.payRefundId) > 0) {
    const awaitingAudit = Number(row.refundAuditStatus) === 0 && !(Number(row.payRefundId) > 0)
    return { text: awaitingAudit ? '待审核' : '退款中', type: 'warning' }
  }
  return { text: '暂无退款', type: 'info' }
}

export function orderDuration(value: unknown) {
  return value == null || value === '' ? '—' : `${Number((Number(value) / 60).toFixed(2))} 小时`
}

export function voucherImages(value: unknown): string[] {
  if (!value) return []
  let parsed = value
  if (typeof value === 'string') {
    try {
      parsed = JSON.parse(value)
    }
    catch {
      parsed = value
    }
  }
  return (Array.isArray(parsed) ? parsed : [parsed]).filter(
    (item): item is string => typeof item === 'string' && !!item,
  )
}
