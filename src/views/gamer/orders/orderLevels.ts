import type { InjectionKey, Ref } from 'vue'

import type { OrderRecord } from './orderTypes'

import type { LevelConfig } from '@/api/gamer/levelconfig'

export const orderLevelsKey: InjectionKey<Readonly<Ref<readonly LevelConfig[]>>> = Symbol('order-levels')

function findLevel(value: string, row: OrderRecord, levels: readonly LevelConfig[]) {
  const matching = levels.filter(level => level.levelNumber === Number(value) && level.categoryType !== 2)
  const categoryLevels = matching.filter(level => Number(level.categoryId) === Number(row.categoryId))
  const candidates = categoryLevels.length ? categoryLevels : matching.filter(level => level.categoryId == null)
  return candidates.find(level => level.gameRegion?.split(',').includes(row.gameRegion))
    || candidates.find(level => !level.gameRegion)
    || candidates[0]
}

export function orderLevelNames(value: unknown, row: OrderRecord, levels: readonly LevelConfig[] = []) {
  if (value == null || value === '') return '—'
  const values = (Array.isArray(value) ? value.map(String) : String(value).split(/[,，]/)).map(item => item.trim()).filter(Boolean)
  return values.map(item => findLevel(item, row, levels)?.levelName || (Number.isFinite(Number(item)) ? `等级 ${item}` : item)).join('、') || '—'
}

export function orderProductImage(row: OrderRecord, levels: readonly LevelConfig[] = []) {
  if (row.productPicUrl) return row.productPicUrl
  const values = String(row.userPickLevel || row.levelDecided || '').split(/[,，]/)
  return values.map(value => findLevel(value.trim(), row, levels)?.productImage).find(Boolean) || ''
}
