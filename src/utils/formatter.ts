import { fenToYuan, floatToFixed2 } from '@/utils'

// 格式化金额【分转元】
export function fenToYuanFormat(_, __, cellValue: any, ___) {
  return `￥${floatToFixed2(cellValue)}`
}

/** 分转元，展示千位分隔符和两位小数 */
export function formatYuan(fen = 0): string {
  return Number(fenToYuan(fen)).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
