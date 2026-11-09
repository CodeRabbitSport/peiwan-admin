import request from '@/config/axios'

export interface LinkedTenant {
  id: number
  name: string
  selected: boolean
  reciprocal: boolean
  effective: boolean
  relationState: 'ACTIVE' | 'PENDING' | 'INCOMING' | 'DISABLED' | 'NONE'
}
export interface ConfigOptions {
  categories: { id: number, name: string, gameType?: number, regions: string }[]
  levels: { id: number, categoryId?: number, levelNumber: number, name: string, regions?: string }[]
}
export interface QualificationRule {
  id?: number
  tenantId?: number
  relatedTenantId: number
  categoryId: number
  categoryName?: string
  relatedCategoryId: number
  relatedCategoryName?: string
  levelNumber: number
  levelName?: string
  relatedLevelNumber: number
  relatedLevelName?: string
  status: number
  regionMappings: Record<string, string>
}
export interface QualificationRuleBatch {
  id?: number
  tenantId?: number
  relatedTenantId: number
  categoryIds: number[]
  relatedCategoryIds: number[]
  levelNumbers?: number[]
  relatedLevelNumbers?: number[]
  status: number
  regionMappings: Record<string, string>
}
export interface SettlementRecord {
  id: number
  tenantId: number
  orderId: number
  orderNo: string
  orderTenantName: string
  acceptorTenantId: number
  acceptorTenantName: string
  acceptorId: number
  acceptorName: string
  eventType: 'SETTLE' | 'REFUND'
  amount: number
  walletBalanceAmount: number
  depositAmount: number
  recoveredBalanceAmount: number
  recoveredDepositAmount: number
  pendingRecoveryAmount: number
  createTime: string
}
export interface RelatedStats {
  orderCount: number
  completedOrderCount: number
  actualAmount: number
  settledAmount: number
  recoveredAmount: number
  pendingRecoveryAmount: number
  netFighterAmount: number
  bilateralPayableAmount: number
  platformProfit: number
}
const relation = '/gamer/tenant-order-relation'
const settlement = '/gamer/tenant-order-settlement'
export const getLinkedTenants = (tenantId?: number): Promise<LinkedTenant[]> => request.get({ url: `${relation}/list`, params: { tenantId } })
export const getEffectiveTenants = (): Promise<LinkedTenant[]> => request.get({ url: `${relation}/effective-list` })
export const saveLinkedTenants = (relatedTenantIds: number[], tenantId?: number) => request.put({ url: `${relation}/save`, data: { tenantId, relatedTenantIds } })
export const getRules = (tenantId?: number, relatedTenantId?: number): Promise<QualificationRule[]> => request.get({ url: `${relation}/rules`, params: { tenantId, relatedTenantId } })
export const saveRule = (data: QualificationRule) => request.post({ url: `${relation}/rule`, data })
export const saveRules = (data: QualificationRuleBatch): Promise<number[]> => request.post({ url: `${relation}/rule-batch`, data })
export const deleteRule = (id: number, tenantId?: number) => request.delete({ url: `${relation}/rule`, params: { id, tenantId } })
export const deleteRules = (ids: number[], tenantId?: number) => request.delete({ url: `${relation}/rule-batch`, data: { ids, tenantId } })
export const getConfigOptions = (tenantId?: number, configTenantId?: number): Promise<ConfigOptions> => request.get({ url: `${relation}/config-options`, params: { tenantId, configTenantId } })
export const getSettlements = (params: Record<string, unknown>): Promise<{ list: SettlementRecord[], total: number }> => request.get({ url: `${settlement}/page`, params })
export const recoverSettlement = (id: number) => request.post({ url: `${settlement}/recover`, params: { id } })
export const getRelatedStats = (params: Record<string, unknown>): Promise<RelatedStats> => request.get({ url: `${settlement}/stats`, params })

export interface LinkedOrderChatMessage {
  id: number
  senderName: string
  messageType: number
  messageContent: string
  fileUrl?: string
  createTime: string
}
export const getLinkedOrderChat = (orderId: number, pageNo: number): Promise<{ list: LinkedOrderChatMessage[], total: number }> => request.get({ url: '/gamer/tenant-order-chat/history', params: { orderId, pageNo, pageSize: 20 } })
