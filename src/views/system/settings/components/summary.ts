/** 总览卡片上自定义字段的摘要。 */
import type { Field } from '../catalog'
import type { SettingsStore } from '../useSettings'

import { fromMinutes, normalizeThemeColor, summaryOf } from '../format'
import { parseAccounts } from '../tencent'

const UNIT = { minute: '分钟', hour: '小时', day: '天' }

export function cardValue(field: Field, store: SettingsStore): string {
  const v = store.values
  switch (field.component) {
    case 'OrderTimeoutField': {
      const t = fromMinutes(v.siteConfigOrderTimeoutTime)
      return `${t.value} ${UNIT[t.unit]}`
    }
    case 'TencentAccountsField': {
      const r = parseAccounts(store.existing.value)
      return r.ok ? `${r.accounts.length} 个账号` : '格式有误'
    }
    case 'H5LinkField': return v.siteConfigHtmlH5Key ? '已生成' : '未生成'
    case 'NavTextField': return [v.copywritingConfigEscortText, v.copywritingConfigCompanionText, v.copywritingConfigRankText].join(' · ')
    case 'AutoPickOrderField': return v.appConfigEnableAutoPickOrder ? '已开启' : '已关闭'
    case 'ThemeField': return normalizeThemeColor(v.decorationConfigThemeColor)
    case 'AliyunRealNameField': case 'AssessmentCodeField': case 'MiniProgramField': case 'DecorationPreviewField': return '进入查看'
  }
  return field.key ? summaryOf(field, v[field.key]) : ''
}
/** 卡片上直接画开关的字段。自动接单会批量更新用户状态，只在分类页里改。 */
export const switchKey = (field: Field) => (field.type === 'switch' ? field.key : undefined)
