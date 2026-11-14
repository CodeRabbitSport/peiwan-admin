/** 设置中心的值转换与展示。规则沿用 systemconfig/index.vue 与 page/Setting.vue。 */
import type { Field } from './catalog'

export type TimeUnit = 'minute' | 'hour' | 'day'
const UNIT_MINUTES: Record<TimeUnit, number> = { minute: 1, hour: 60, day: 1440 }

/** 订单超时时间按能整除的最大单位显示。 */
export function fromMinutes(minutes: number): { value: number, unit: TimeUnit } {
  const m = Number(minutes) || 0
  if (m === 0) return { value: 0, unit: 'minute' }
  if (m % 1440 === 0) return { value: m / 1440, unit: 'day' }
  if (m % 60 === 0) return { value: m / 60, unit: 'hour' }
  return { value: m, unit: 'minute' }
}
export const toMinutes = (value: number, unit: TimeUnit) => (Number(value) || 0) * UNIT_MINUTES[unit]

export function normalizeCarousel(value: unknown): string[] {
  let parsed = value
  if (typeof parsed === 'string') {
    if (!parsed.trim()) return []
    try {
      parsed = JSON.parse(parsed)
    }
    catch { return [] }
  }
  return Array.isArray(parsed) ? parsed.map(i => String(i ?? '').trim()).filter(Boolean) : []
}

export const DEFAULT_THEME_COLOR = '#FEC328'
export const DEFAULT_HOME_CUSTOMER_SERVICE_IMAGE = 'https://kuaiyoudj.oss-cn-beijing.aliyuncs.com/static/ui-v2/customer-service.png'

export const THEME_DEFAULTS = {
  primaryColor: '#FEC328',
  accentColor: '#FEC328',
  primaryTextColor: '#48371E',
  textColor: '#48371E',
  textSecondaryColor: '#806D4E',
  textMutedColor: '#9C8C71',
  textPlaceholderColor: '#B8AD9C',
  pageBackgroundColor: '#FDFDFB',
  surfaceColor: '#FFFDF8',
  surfaceMutedColor: '#FBF5E5',
  surfaceDeepColor: '#F5E5BB',
  surfaceWarmColor: '#FDFAF2',
  surfaceHighlightColor: '#FFF7DF',
  surfaceCoolColor: '#D9FBFF',
  borderColor: '#FFE8B8',
  borderStrongColor: '#F2C55D',
  darkColor: '#48371E',
  lightTextColor: '#FFFAF2',
  headerGradientStartColor: '#FDE081',
  headerGradientEndColor: 'rgb(253 224 129 / 0%)',
  shadowColor: 'rgb(72 55 30 / 16%)',
  overlayColor: 'rgb(72 55 30 / 62%)',
  successColor: '#25A969',
  warningColor: '#FB7F18',
  dangerColor: '#E65A4F',
  genderFemaleColor: '#F287C0',
  buttonPrimaryColor: '#FEC328',
  buttonPrimaryTextColor: '#48371E',
  buttonHighlightColor: 'rgb(255 255 255 / 35%)',
  buttonHighlightSubtleColor: 'rgb(255 255 255 / 12%)',
  buttonOutlineColor: '#FFFDF8',
  buttonDarkColor: '#48371E',
  buttonDarkTextColor: '#FFFAF2',
  popupBackgroundColor: '#FFF8E6',
  navbarTextColor: '#48371E',
  navbarBackgroundColor: 'transparent',
  navbarBorderColor: '#FFE8B8',
  pageBackgroundImage: '',
  headerBackgroundImage: '/static/ui-v2/header-bg.png',
  loginBackgroundImage: '/static/ui-v2/login/login-bg.png',
  popupBackgroundImage: '',
} as const
export type ThemeKey = keyof typeof THEME_DEFAULTS
export type ThemeConfig = Record<ThemeKey, string>

export function normalizeThemeColor(value: unknown): string {
  const v = String(value || '').trim()
  return /^#[0-9a-f]{6}$/i.test(v) ? v.toUpperCase() : DEFAULT_THEME_COLOR
}

const ALIASES: Record<string, string[]> = {
  primaryTextColor: ['buttonTextColor'],
  textSecondaryColor: ['secondaryTextColor'],
  textMutedColor: ['mutedTextColor'],
  textPlaceholderColor: ['placeholderColor'],
  surfaceMutedColor: ['inputBackgroundColor', 'inputBg'],
  buttonPrimaryColor: ['buttonColor', 'primaryButtonColor'],
  buttonPrimaryTextColor: ['buttonTextColor'],
}

/** 主题色系：解析 JSON（兼容 theme/tokens/colors 嵌套与旧别名），缺项补默认值，主色以单独的主题色为准。 */
export function normalizeTheme(value: unknown, primary?: string): ThemeConfig {
  let parsed: Record<string, any> = {}
  if (typeof value === 'string' && value.trim()) {
    try {
      parsed = JSON.parse(value)
    }
    catch { parsed = {} }
  }
  else if (value && typeof value === 'object') {
    parsed = { ...(value as object) }
  }
  const nested = ['theme', 'tokens', 'colors'].find(k => parsed[k] && typeof parsed[k] === 'object')
  if (nested) parsed = { ...parsed[nested] }
  Object.entries(ALIASES).forEach(([target, names]) => {
    if (String(parsed[target] || '').trim()) return
    const alias = names.find(n => String(parsed[n] || '').trim())
    if (alias) parsed[target] = parsed[alias]
  })
  const next = { ...THEME_DEFAULTS, ...parsed } as ThemeConfig
  ;(Object.keys(THEME_DEFAULTS) as ThemeKey[]).forEach((k) => {
    if (!String(next[k] || '').trim())
      next[k] = THEME_DEFAULTS[k]
  })
  next.primaryColor = normalizeThemeColor(primary || next.primaryColor)
  return next
}

/** 微信防红链接完整地址。 */
export function h5Url(key: string, domain: string): string {
  if (!key) return ''
  const raw = String(domain || '').trim()
  const origin = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`
  return `${origin.replace(/\/+$/, '')}/html/${key}`
}

function hasRichContent(value: unknown) {
  const html = String(value || '')
  return html.replace(/<[^>]*>/g, '').trim() !== '' || /<img/i.test(html)
}

/** 总览卡片上一行的值。开关不走这里（直接画开关）。 */
export function summaryOf(field: Field, value: unknown): string {
  const empty = value === undefined || value === null || value === '' || (Array.isArray(value) && !value.length)
  switch (field.type) {
    case 'number': return empty ? '未填写' : `${value} ${field.unit ?? ''}`.trim()
    case 'richtext': return hasRichContent(value) ? '已填写' : '未填写'
    case 'image': return empty ? '未上传' : '已上传'
    case 'images': return normalizeCarousel(value).length ? `${normalizeCarousel(value).length} 张` : '未上传'
    case 'select': return field.options?.find(o => o.value === value)?.label ?? String(value ?? '')
    default: return empty ? '未填写' : String(value)
  }
}

/** 主题色系里可编辑的项，顺序与文案沿用 page/Setting.vue（弹窗背景图在旧页面已注释，不显示）。 */
export const THEME_FIELDS: { key: ThemeKey, label: string, desc: string, image?: boolean }[] = [
  ['primaryColor', '主色', '导航、选中态和主要操作'],
  ['accentColor', '强调色', '高亮、价格和重点提示'],
  ['primaryTextColor', '主色文字', '主色按钮和高亮区域文字'],
  ['pageBackgroundColor', '页面背景', '页面整体底色'],
  ['surfaceColor', '卡片背景', '卡片、弹窗和输入容器'],
  ['surfaceMutedColor', '浅色表面', '输入框和次级容器'],
  ['surfaceDeepColor', '深色表面', '选中态和强调区域底色'],
  ['surfaceWarmColor', '暖色表面', '订单、收益等浅暖卡片背景'],
  ['surfaceHighlightColor', '高亮表面', '提示和重点区域背景'],
  ['surfaceCoolColor', '冷色表面', '申请入口等浅色背景'],
  ['borderColor', '边框色', '卡片、分割线和输入边框'],
  ['borderStrongColor', '强调边框', '主要按钮和选中态边框'],
  ['textColor', '主文字', '标题和主要内容'],
  ['textSecondaryColor', '次文字', '辅助说明和标签'],
  ['textMutedColor', '弱文字', '禁用态和弱提示'],
  ['textPlaceholderColor', '占位文字', '输入框占位符'],
  ['darkColor', '深色操作', '深色按钮和强调底'],
  ['lightTextColor', '深色底文字', '深色按钮上的浅色文字'],
  ['headerGradientStartColor', '顶部渐变起点', '页面顶部背景渐变起始色'],
  ['headerGradientEndColor', '顶部渐变终点', '页面顶部背景渐变结束色'],
  ['shadowColor', '阴影色', '卡片和弹窗阴影'],
  ['overlayColor', '遮罩色', '弹窗遮罩基色'],
  ['successColor', '成功色', '成功状态和完成提示'],
  ['warningColor', '警告色', '警告状态和待处理提示'],
  ['dangerColor', '危险色', '删除、取消和错误提示'],
  ['genderFemaleColor', '女性卡片色', '首页女性用户卡片和陪玩渐变'],
  ['buttonPrimaryColor', '主按钮背景', '主要操作按钮背景'],
  ['buttonPrimaryTextColor', '主按钮文字', '主按钮文字颜色'],
  ['buttonHighlightColor', '按钮高光', '主按钮顶部高光'],
  ['buttonHighlightSubtleColor', '按钮弱高光', '深色按钮顶部高光'],
  ['buttonOutlineColor', '描边按钮背景', '次要描边按钮背景'],
  ['buttonDarkColor', '深色按钮背景', '深色操作按钮背景'],
  ['buttonDarkTextColor', '深色按钮文字', '深色按钮文字颜色'],
  ['popupBackgroundColor', '弹窗背景', '主题弹窗容器'],
  ['navbarTextColor', '导航文字', '页面导航栏文字'],
  ['navbarBackgroundColor', '导航背景', '页面导航栏背景'],
  ['navbarBorderColor', '导航边框', '页面导航栏边框'],
  ['pageBackgroundImage', '页面背景图', '应用于全局页面底图', true],
  ['headerBackgroundImage', '顶部背景图', '应用于页面顶部主视觉', true],
  ['loginBackgroundImage', '登录页背景图', '手机号登录页整屏背景', true],
].map(([key, label, desc, image]) => ({ key: key as ThemeKey, label: label as string, desc: desc as string, ...(image ? { image: true } : {}) }))

export const THEME_KEYS = ['decorationConfigThemeColor', 'decorationConfigThemeTokens', 'decorationConfigTheme'] as const

/** 保存主题时要写的三个配置键：单独的主题色、色系 JSON 新键、旧别名，主色保持一致。 */
export function themeSaveEntries(theme: ThemeConfig, primary: string): [string, unknown][] {
  const color = normalizeThemeColor(primary)
  const tokens = normalizeTheme({ ...theme, primaryColor: color }, color)
  return [[THEME_KEYS[0], color], [THEME_KEYS[1], tokens], [THEME_KEYS[2], tokens]]
}
