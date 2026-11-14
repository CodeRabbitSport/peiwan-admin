/** 腾讯广告回传账号：读取、校验与监控连接。规则沿用 systemconfig/index.vue。 */
import type { ExistingMap } from './configMeta'

export interface TencentAccount {
  id: string
  name: string
  accessToken: string
  accountId: string
  actionSetId: string
  wechatAppId: string
  monitorKey: string
}
export const ACCOUNTS_KEY = 'appConfigTencentAttributionAccounts'
const FIELDS = ['name', 'accessToken', 'accountId', 'actionSetId', 'wechatAppId', 'monitorKey'] as const
const LEGACY_KEYS: Record<string, string> = {
  accessToken: 'appConfigTencentAttributionAccessToken',
  accountId: 'appConfigTencentAttributionAccountId',
  actionSetId: 'appConfigTencentAttributionActionSetId',
  wechatAppId: 'appConfigTencentAttributionWechatAppId',
  monitorKey: 'appConfigTencentAttributionMonitorKey',
}

export const MONITOR_TYPES = [
  { type: 'click', title: '广告点击', description: '营销载体选择微信小程序；回调参数由腾讯广告替换。', query: 'account_id=__ACCOUNT_ID__&click_id=__CLICK_ID__&click_time=__CLICK_TIME__&wechat_openid=__WECHAT_OPEN_ID__&callback=__CALLBACK__' },
  { type: 'impress', title: '广告曝光', description: '曝光监测需按腾讯广告要求使用新版转化归因。', query: 'account_id=__ACCOUNT_ID__&impression_id=__IMPRESSION_ID__&impression_time=__IMPRESSION_TIME__&callback=__CALLBACK__' },
  { type: 'channel', title: '视频号', description: '营销载体类型选择微信视频号。', query: 'advertiser_id=__ADVERTISER_ID__&adgroup_id=__ADGROUP_ID__&act_type=__ACT_TYPE__&act_id=__ACT_ID__&act_time=__ACT_TIME__&callback=__CALLBACK__' },
] as const
export type MonitorType = typeof MONITOR_TYPES[number]['type']

export function generateKey(): string {
  const bytes = new Uint8Array(24)
  globalThis.crypto.getRandomValues(bytes)
  return Array.from(bytes, v => v.toString(16).padStart(2, '0')).join('')
}

export function newAccount(wechatAppId = ''): TencentAccount {
  return { id: generateKey(), name: '', accessToken: '', accountId: '', actionSetId: '', wechatAppId, monitorKey: generateKey() }
}

export type ParseResult = { ok: true, accounts: TencentAccount[] } | { ok: false }

export function parseAccounts(existing: ExistingMap): ParseResult {
  const stored = existing[ACCOUNTS_KEY]
  if (!stored) {
    const legacy = { id: 'legacy', name: '现有回传账号' } as TencentAccount
    Object.entries(LEGACY_KEYS).forEach(([f, k]) => {
      (legacy as any)[f] = String(existing[k]?.configValue || '').trim()
    })
    return { ok: true, accounts: Object.keys(LEGACY_KEYS).some(f => (legacy as any)[f]) ? [legacy] : [] }
  }
  try {
    const parsed = JSON.parse(String(stored.configValue || '[]'))
    if (!Array.isArray(parsed) || parsed.some(i => !i || typeof i !== 'object' || Array.isArray(i))) return { ok: false }
    const ids = new Set<string>()
    return { ok: true, accounts: parsed.map((item) => {
      let id = String(item.id || '').trim() || generateKey()
      if (ids.has(id)) id = generateKey()
      ids.add(id)
      const account = { id } as TencentAccount
      FIELDS.forEach((f) => {
        account[f] = String(item[f] || '').trim()
      })
      return account
    }) }
  }
  catch {
    return { ok: false }
  }
}

function isPositiveLong(value: string) {
  const n = value.replace(/^0+/, '')
  return /^\d+$/.test(value) && n.length > 0 && (n.length < 19 || (n.length === 19 && n <= '9223372036854775807'))
}

export type ValidateResult = { ok: true, accounts: TencentAccount[] } | { ok: false, index: number, message: string }

/** 保存前校验；通过时返回整理后的账号（去空格、去前导 0）。 */
export function validateAccounts(input: TencentAccount[]): ValidateResult {
  const accounts = input.map(a => ({ ...a, name: a.name.trim(), accessToken: a.accessToken.trim(), accountId: a.accountId.trim(), actionSetId: a.actionSetId.trim(), wechatAppId: a.wechatAppId.trim(), monitorKey: a.monitorKey || generateKey() }))
  const accountIds = new Set<string>()
  const monitorKeys = new Set<string>()
  for (const [index, a] of accounts.entries()) {
    if (!a.accessToken || !isPositiveLong(a.accountId) || !isPositiveLong(a.actionSetId) || !/^wx[a-z0-9]{16}$/i.test(a.wechatAppId)) {
      return { ok: false, index, message: `第 ${index + 1} 个回传账号配置不完整或格式不正确，请填写密钥、有效的账号 ID、数据源 ID 和小程序 AppID` }
    }
    a.accountId = a.accountId.replace(/^0+/, '')
    a.actionSetId = a.actionSetId.replace(/^0+/, '')
    if (accountIds.has(a.accountId)) return { ok: false, index, message: `腾讯广告账号 ${a.accountId} 重复，请删除重复配置` }
    if (!/^[\w-]{16,128}$/.test(a.monitorKey) || monitorKeys.has(a.monitorKey)) {
      return { ok: false, index, message: `第 ${index + 1} 个账号的监控连接密钥无效或重复，请重新生成连接` }
    }
    accountIds.add(a.accountId)
    monitorKeys.add(a.monitorKey)
  }
  return { ok: true, accounts }
}

/** 已保存的账号才有监控连接；未保存或改过账号 ID / 密钥时返回空。 */
export function monitorUrl(account: TencentAccount, type: MonitorType, tenantId: string | number | undefined, saved: TencentAccount[]): string {
  const monitor = MONITOR_TYPES.find(m => m.type === type)!
  const isSaved = saved.some(s => s.id === account.id && s.accountId === account.accountId.trim() && s.monitorKey === account.monitorKey)
  if (!tenantId || !account.monitorKey || !isSaved) return ''
  return `https://api.zszs5.cn/app-api/gamer/tencent-attribution/monitor/${tenantId}/${account.monitorKey}/${monitor.type}?${monitor.query}`
}

export function isSaved(account: TencentAccount, saved: TencentAccount[]) {
  return saved.some(s => JSON.stringify(s) === JSON.stringify(account))
}
