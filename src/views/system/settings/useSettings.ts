import type { Field } from './catalog'
import type { ExistingMap } from './configMeta'

import { reactive, ref } from 'vue'

import type { SystemConfig } from '@/api/gamer/systemconfig'

import { CATEGORIES } from './catalog'
import { buildSaveParams } from './configMeta'
import { DEFAULT_HOME_CUSTOMER_SERVICE_IMAGE, normalizeCarousel } from './format'

export interface SettingsApi {
  list: () => Promise<SystemConfig[] | undefined>
  update: (params: SystemConfig) => Promise<unknown>
}

/** 从未保存过的键显示的值，与旧页面一致。 */
const DEFAULTS: Record<string, unknown> = {
  appConfigFighterRankLimit: 10,
  siteConfigEnableAliyunRealName: true,
  siteConfigEnableMobileRegion: true,
  siteConfigEnableComputerRegion: true,
  siteConfigEnableAssessmentCode: true,
  siteConfigIndexDialogFrequency: 'daily',
  siteConfigOrderTimeoutTime: 15,
  copywritingConfigEscortText: '护航',
  copywritingConfigCompanionText: '陪玩',
  copywritingConfigRankText: '排行榜',
  siteConfigMerchantCustomerServiceTitle: '商行咨询',
  decorationConfigThemeColor: '#FEC328',
  decorationConfigHomeCustomerService: DEFAULT_HOME_CUSTOMER_SERVICE_IMAGE,
}
const REGION = ['siteConfigEnableMobileRegion', 'siteConfigEnableComputerRegion']

const FIELD_TYPE: Record<string, Field['type']> = Object.fromEntries(
  CATEGORIES.flatMap(c => c.tabs.flatMap(t => t.fields)).filter(f => f.key).map(f => [f.key!, f.type]),
)
FIELD_TYPE.siteConfigOrderTimeoutTime = 'number'
FIELD_TYPE.appConfigEnableAutoPickOrder = 'switch'

function coerce(key: string, raw: string | undefined): unknown {
  if (FIELD_TYPE[key] === 'images') return normalizeCarousel(raw)
  if (raw === undefined || raw === null || raw === '') return DEFAULTS[key] ?? (FIELD_TYPE[key] === 'switch' ? false : raw === '' ? '' : undefined)
  if (FIELD_TYPE[key] === 'switch') return raw === 'true' || raw === '1'
  if (FIELD_TYPE[key] === 'number') return Number(raw)
  return String(raw)
}

export function createSettings(api: SettingsApi) {
  const values = reactive<Record<string, any>>({})
  const raw = reactive<Record<string, string>>({})
  const existing = ref<ExistingMap>({})
  const loading = ref(false)
  const saving = reactive(new Set<string>())
  const error = ref('')
  const allKeys = [...new Set([...Object.keys(FIELD_TYPE), ...Object.keys(DEFAULTS)])]

  function applyList(list: SystemConfig[]) {
    existing.value = Object.fromEntries(list.filter(i => i.configKey).map(i => [i.configKey!, i]))
  }

  async function load() {
    loading.value = true
    error.value = ''
    try {
      const list = (await api.list()) || []
      applyList(list)
      const keys = new Set([...allKeys, ...Object.keys(existing.value)])
      keys.forEach((key) => {
        const value = existing.value[key]?.configValue
        if (value !== undefined) raw[key] = value
        values[key] = coerce(key, value)
      })
    }
    finally {
      loading.value = false
    }
  }

  /** 保存一个配置键。返回是否已保存；被规则拦下时返回 false，并把原因写到 error。 */
  async function save(key: string, value: unknown): Promise<boolean> {
    error.value = ''
    if (REGION.includes(key) && value === false && values[REGION.find(k => k !== key)!] === false) {
      values[key] = true
      error.value = '手机端区服和电脑端区服至少需要开启一个'
      return false
    }
    saving.add(key)
    try {
      await api.update(buildSaveParams(key, value, existing.value))
      values[key] = value
      raw[key] = buildSaveParams(key, value, {}).configValue
      if (!existing.value[key]?.id) applyList((await api.list()) || [])
      else existing.value = { ...existing.value, [key]: { ...existing.value[key], configValue: raw[key] } }
      return true
    }
    finally {
      saving.delete(key)
    }
  }

  return { values, raw, existing, loading, saving, error, load, save }
}

export type SettingsStore = ReturnType<typeof createSettings>
