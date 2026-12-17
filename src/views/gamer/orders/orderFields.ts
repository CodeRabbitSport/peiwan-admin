import type { OrderRecord, OrderType } from './orderTypes'

import { orderMoney, orderStatus, orderStatuses, orderTime, payStatuses } from './orderTypes'

export interface OrderField {
  key: string
  label: string
  group: string
  kind: 'money' | 'time' | 'select' | 'textarea' | 'json' | 'text'
}

const companionFields: OrderField[] = [
  { key: 'orderNo', label: '订单号', group: '订单与服务', kind: 'text' },
  { key: 'userId', label: '下单用户 ID', group: '订单与服务', kind: 'text' },
  { key: 'categoryId', label: '服务分类 ID', group: '订单与服务', kind: 'text' },
  { key: 'levelDecided', label: '已确定接单等级', group: '订单与服务', kind: 'text' },
  { key: 'productPrice', label: '服务单价', group: '订单与服务', kind: 'money' },
  { key: 'productPriceDifference', label: '下单差价', group: '金额与优惠', kind: 'money' },
  { key: 'productDuration', label: '服务时长（分钟）', group: '订单与服务', kind: 'text' },
  { key: 'orderStatus', label: '订单状态', group: '订单与服务', kind: 'select' },
  { key: 'orderRemark', label: '订单备注', group: '订单与服务', kind: 'textarea' },
  { key: 'totalAmount', label: '订单总金额', group: '金额与优惠', kind: 'money' },
  { key: 'discountAmount', label: '活动优惠', group: '金额与优惠', kind: 'money' },
  { key: 'couponAmount', label: '优惠券抵扣', group: '金额与优惠', kind: 'money' },
  { key: 'actualAmount', label: '实际支付', group: '金额与优惠', kind: 'money' },
  { key: 'differenceAmount', label: '完单差价', group: '金额与优惠', kind: 'money' },
  { key: 'platformFee', label: '原平台分配金额', group: '金额与优惠', kind: 'money' },
  { key: 'parentId', label: '上级用户 ID', group: '金额与优惠', kind: 'text' },
  { key: 'parentFee', label: '上级分佣金额', group: '金额与优惠', kind: 'money' },
  { key: 'parentFeeRate', label: '上级分佣比例', group: '金额与优惠', kind: 'text' },
  { key: 'acceptorAmount', label: '原接单人分配金额', group: '金额与优惠', kind: 'money' },
  { key: 'userCouponId', label: '用户优惠券记录 ID', group: '金额与优惠', kind: 'text' },
  { key: 'couponId', label: '优惠券 ID', group: '金额与优惠', kind: 'text' },
  { key: 'deadlineTime', label: '订单截止时间', group: '履约与人员', kind: 'time' },
  { key: 'startTime', label: '服务开始时间', group: '履约与人员', kind: 'time' },
  { key: 'startTimeForCustomer', label: '用户确认开始时间', group: '履约与人员', kind: 'time' },
  { key: 'completeTime', label: '接单人完成时间', group: '履约与人员', kind: 'time' },
  { key: 'completeVoucher', label: '结单凭证', group: '履约与人员', kind: 'text' },
  { key: 'completeRejectReason', label: '结单驳回原因', group: '履约与人员', kind: 'textarea' },
  { key: 'confirmTime', label: '用户确认完成时间', group: '履约与人员', kind: 'time' },
  { key: 'expireTime', label: '支付过期时间', group: '履约与人员', kind: 'time' },
  { key: 'payStatus', label: '支付状态', group: '支付与退款', kind: 'select' },
  { key: 'payTime', label: '支付时间', group: '支付与退款', kind: 'time' },
  { key: 'payChannelCode', label: '支付渠道', group: '支付与退款', kind: 'text' },
  { key: 'payOrderId', label: '支付订单 ID', group: '支付与退款', kind: 'text' },
  { key: 'cancelReason', label: '取消原因', group: '支付与退款', kind: 'textarea' },
  { key: 'cancelTime', label: '取消时间', group: '支付与退款', kind: 'time' },
  { key: 'cancelUserId', label: '取消操作人 ID', group: '支付与退款', kind: 'text' },
  { key: 'refundStatus', label: '退款状态', group: '支付与退款', kind: 'text' },
  { key: 'refundApplyReason', label: '退款申请原因', group: '支付与退款', kind: 'textarea' },
  { key: 'refundApplyTime', label: '退款申请时间', group: '支付与退款', kind: 'time' },
  { key: 'refundAuditStatus', label: '退款审核结果', group: '支付与退款', kind: 'select' },
  { key: 'refundAuditReason', label: '退款审核说明', group: '支付与退款', kind: 'textarea' },
  { key: 'refundAuditTime', label: '退款审核时间', group: '支付与退款', kind: 'time' },
  { key: 'refundAuditUserId', label: '退款审核人 ID', group: '支付与退款', kind: 'text' },
  { key: 'refundAmount', label: '退款金额', group: '支付与退款', kind: 'money' },
  { key: 'refundTime', label: '退款完成时间', group: '支付与退款', kind: 'time' },
  { key: 'payRefundId', label: '支付退款单 ID', group: '支付与退款', kind: 'text' },
  { key: 'complaintStatus', label: '投诉状态', group: '支付与退款', kind: 'select' },
  { key: 'gameRegion', label: '游戏区服', group: '订单与服务', kind: 'text' },
  { key: 'userPickLevel', label: '用户所选等级', group: '订单与服务', kind: 'text' },
  { key: 'transferChannelPackageInfo', label: '转账渠道包信息', group: '来源与扩展', kind: 'json' },
  { key: 'acceptorStatus', label: '接单状态', group: '履约与人员', kind: 'select' },
  { key: 'acceptConfirmTime', label: '确认接单时间', group: '履约与人员', kind: 'time' },
  { key: 'captainId', label: '队长用户 ID', group: '履约与人员', kind: 'text' },
]

const fighterFields: OrderField[] = [
  { key: 'orderTenantId', label: '订单来源租户 ID', group: '来源与扩展', kind: 'text' },
  { key: 'orderTenantName', label: '订单来源租户', group: '来源与扩展', kind: 'text' },
  { key: 'relatedOrder', label: '关联订单', group: '来源与扩展', kind: 'text' },
  { key: 'canManageOrder', label: '当前站管理权限', group: '来源与扩展', kind: 'text' },
  { key: 'id', label: '订单记录 ID', group: '订单与服务', kind: 'text' },
  { key: 'orderNo', label: '订单号', group: '订单与服务', kind: 'text' },
  { key: 'userId', label: '下单用户 ID', group: '订单与服务', kind: 'text' },
  { key: 'acceptorId', label: '接单人用户 ID', group: '履约与人员', kind: 'text' },
  { key: 'acceptTime', label: '接单时间', group: '履约与人员', kind: 'time' },
  { key: 'productId', label: '商品 ID', group: '订单与服务', kind: 'text' },
  { key: 'productName', label: '商品名称', group: '订单与服务', kind: 'text' },
  { key: 'productDesc', label: '商品描述', group: '订单与服务', kind: 'textarea' },
  { key: 'productPicUrl', label: '商品图片', group: '订单与服务', kind: 'text' },
  { key: 'productPrice', label: '服务单价', group: '订单与服务', kind: 'money' },
  { key: 'productCount', label: '购买数量', group: '订单与服务', kind: 'text' },
  { key: 'orderStatus', label: '订单状态', group: '订单与服务', kind: 'select' },
  { key: 'totalAmount', label: '订单总金额', group: '金额与优惠', kind: 'money' },
  { key: 'discountAmount', label: '活动优惠', group: '金额与优惠', kind: 'money' },
  { key: 'couponAmount', label: '优惠券抵扣', group: '金额与优惠', kind: 'money' },
  { key: 'actualAmount', label: '实际支付', group: '金额与优惠', kind: 'money' },
  { key: 'platformFee', label: '原平台分配金额', group: '金额与优惠', kind: 'money' },
  { key: 'acceptorAmount', label: '原接单人分配金额', group: '金额与优惠', kind: 'money' },
  { key: 'compensationAmount', label: '炸单补偿金额', group: '金额与优惠', kind: 'money' },
  { key: 'userCouponId', label: '用户优惠券记录 ID', group: '金额与优惠', kind: 'text' },
  { key: 'couponId', label: '优惠券 ID', group: '金额与优惠', kind: 'text' },
  { key: 'deadlineTime', label: '订单截止时间', group: '履约与人员', kind: 'time' },
  { key: 'startTime', label: '服务开始时间', group: '履约与人员', kind: 'time' },
  { key: 'completeTime', label: '接单人完成时间', group: '履约与人员', kind: 'time' },
  { key: 'confirmTime', label: '用户确认完成时间', group: '履约与人员', kind: 'time' },
  { key: 'payStatus', label: '支付状态', group: '支付与退款', kind: 'select' },
  { key: 'payTime', label: '支付时间', group: '支付与退款', kind: 'time' },
  { key: 'payChannelCode', label: '支付渠道', group: '支付与退款', kind: 'text' },
  { key: 'payChannelDisplay', label: '支付渠道显示名称', group: '来源与扩展', kind: 'text' },
  { key: 'payOrderId', label: '支付订单 ID', group: '支付与退款', kind: 'text' },
  { key: 'categoryType', label: '服务类型', group: '订单与服务', kind: 'text' },
  { key: 'categoryId', label: '服务分类 ID', group: '订单与服务', kind: 'text' },
  { key: 'cancelReason', label: '取消原因', group: '支付与退款', kind: 'textarea' },
  { key: 'cancelTime', label: '取消时间', group: '支付与退款', kind: 'time' },
  { key: 'cancelUserId', label: '取消操作人 ID', group: '支付与退款', kind: 'text' },
  { key: 'refundApplyReason', label: '退款申请原因', group: '支付与退款', kind: 'textarea' },
  { key: 'refundApplyTime', label: '退款申请时间', group: '支付与退款', kind: 'time' },
  { key: 'refundAuditStatus', label: '退款审核结果', group: '支付与退款', kind: 'select' },
  { key: 'refundAuditReason', label: '退款审核说明', group: '支付与退款', kind: 'textarea' },
  { key: 'refundAuditTime', label: '退款审核时间', group: '支付与退款', kind: 'time' },
  { key: 'refundAuditUserId', label: '退款审核人 ID', group: '支付与退款', kind: 'text' },
  { key: 'refundAmount', label: '退款金额', group: '支付与退款', kind: 'money' },
  { key: 'refundTime', label: '退款完成时间', group: '支付与退款', kind: 'time' },
  { key: 'payRefundId', label: '支付退款单 ID', group: '支付与退款', kind: 'text' },
  { key: 'acceptorList', label: '接单人列表', group: '履约与人员', kind: 'json' },
  { key: 'orderRemark', label: '订单备注', group: '订单与服务', kind: 'textarea' },
  { key: 'gameRegion', label: '游戏区服', group: '订单与服务', kind: 'text' },
  { key: 'completeVoucher', label: '结单凭证', group: '履约与人员', kind: 'text' },
  { key: 'completeRejectReason', label: '结单驳回原因', group: '履约与人员', kind: 'textarea' },
  { key: 'acceptorStatus', label: '接单状态', group: '履约与人员', kind: 'select' },
]

export function getOrderFields(type: OrderType): OrderField[] {
  return type === 'companion' ? companionFields : fighterFields
}

export function fieldOptions(key: string) {
  if (key === 'orderStatus') return orderStatuses
  if (key === 'payStatus') return payStatuses
  if (key === 'acceptorStatus') {
    return [
      { value: 0, label: '待接单' },
      { value: 1, label: '已接单' },
    ]
  }
  if (key === 'refundAuditStatus') {
    return [
      { value: 0, label: '待审核' },
      { value: 1, label: '审核通过' },
      { value: 2, label: '审核拒绝' },
    ]
  }
  return [
    { value: 0, label: '未投诉' },
    { value: 1, label: '处理中' },
    { value: 2, label: '已处理' },
  ]
}

export function fieldValue(row: OrderRecord, key: string, type: OrderType) {
  const value = row[key]
  if (value == null || value === '') return '—'
  const field = getOrderFields(type).find(item => item.key === key)
  if (field?.kind === 'money') return orderMoney(value)
  if (field?.kind === 'time' || key === 'createTime') return orderTime(value)
  if (key === 'orderStatus') return orderStatus(row).text
  if (field?.kind === 'select')
    return fieldOptions(key).find(item => item.value === value)?.label || String(value)
  if (typeof value === 'boolean') return value ? '是' : '否'
  if (typeof value === 'object') return JSON.stringify(value, null, 2)
  return String(value)
}
