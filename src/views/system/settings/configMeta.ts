import type { SystemConfig } from '@/api/gamer/systemconfig'

/** 原「页面设置」保存的配置：标题、分组、默认说明沿用 page/Setting.vue 的规则。 */
export const PAGE_TITLES: Record<string, string> = {
  siteConfigLogoUrl: '客户端 LOGO',
  siteConfigSiteName: '网站名称',
  siteConfigPrivacyContent: '隐私协议',
  siteConfigIndexDialogContent: '首页弹窗图片',
  siteConfigEnableIndexDialog: '首页弹窗开关',
  siteConfigIndexDialogFrequency: '首页弹窗频率',
  siteConfigEnableEveryEnterIndexDialog: '首页选择游戏弹窗频率',
  recycleConfigEnableRecycle: '首页回收开关',
  siteConfigEnableVoiceRoom: '语音房开关',
  siteConfigCreateOrderContent: '下单页面内容',
  siteConfigOrderDetailContent: '订单详情页内容',
  siteConfigFighterCenterContent: '打手中心页内容',
  siteConfigClubCenterContent: '俱乐部中心页内容',
  siteConfigHelpCenterContent: '帮助中心页内容',
  siteConfigAboutUsContent: '关于我们',
  siteConfigEmploymentAgreementContent: '入职陪玩协议',
  siteConfigPickOrderAgreementContent: '接单规则',
  siteConfigUserRegisterAgreementContent: '用户注册协议',
  siteConfigProtectionAgreementContent: '未成年人保护',
  serviceOrderConfigVirtualCount: '首页通知内容',
  recycleConfigRuleDetail: '回收规则详情',
  recycleConfigQrCode: '回收二维码',
  siteConfigGlobalProductPlacementMap: '商品全局底部图',
  siteConfigEnableAssessmentCode: '考核码开关',
  siteConfigAssessmentGroupQrCode: '考核群二维码',
  siteConfigBlindBoxAnnouncement: '盲盒公告',
  decorationConfigThemeColor: '客户端主题色',
  decorationConfigThemeTokens: '客户端主题色系',
  decorationConfigTheme: '客户端主题色系',
  decorationConfigHomeBackground: '首页背景图',
  decorationConfigHomeCarousel: '首页轮播图',
  decorationConfigHomeCustomerService: '首页客服图片',
  decorationConfigMineBackground: '我的页面背景图',
  decorationConfigOrderBackground: '陪玩下单页背景图',
  decorationConfigRankBackground: '排行榜背景图',
  decorationConfigApplyBackground: '申请接单页背景图',
  decorationConfigApplyButton: '申请接单页按钮图',
}
const PAGE_GROUPS: [string, string, string][] = [
  ['decorationConfig', 'decorationConfig', '页面装修'],
  ['recycleConfig', 'recycleConfig', '回收配置'],
  ['serviceOrderConfig', 'serviceOrderConfig', '服务订单配置'],
  ['', 'siteConfig', '站点配置'],
]

interface Meta { title: string, group?: [string, string], desc?: string }
const SITE: [string, string] = ['siteConfig', '站点配置']
const APP: [string, string] = ['appConfig', '应用配置']
const NOTICE: [string, string] = ['notificationConfig', '消息通知']
const COPY: [string, string] = ['copywritingConfig', '前端文案']
const nav = (t: string): Meta => ({ title: t, group: COPY, desc: `${t}，用于客户端首页顶部导航` })
const tencent = (t: string): Meta => ({ title: t, group: APP, desc: `${t}，用于腾讯广告小程序购买行为回传` })

/** 原「系统配置」里有专门标题和分组的配置，沿用 systemconfig/index.vue 的 handleSave。其余键标题即键名。 */
export const SYSTEM_META: Record<string, Meta> = {
  siteConfigEsportsSystemImages: { title: '搭建同款电竞系统图片', group: SITE, desc: '客户端「我的 → 搭建同款电竞系统」页面展示的图片列表' },
  appConfigFighterRankLimit: { title: '打手榜单展示人数', group: APP, desc: '当前租户打手、陪玩合并榜单的返回人数，适用于所有排行类型与周期；留空默认 10 人' },
  notificationConfigIsOrderSubscribeSupported: { title: '启用订单订阅通知', group: NOTICE, desc: '开启后，用户支付订单时请求微信订阅授权' },
  notificationConfigOrderSubscribeTemplateCode: { title: '模板编码', group: NOTICE, desc: '订单被接单或开始服务后的微信公众号订阅通知模板' },
  notificationConfigOrderAcceptedGreeting: { title: '接单欢迎语', group: NOTICE, desc: '接单后以接单人身份在订单聊天中自动发送的第一条消息，留空使用默认文案' },
  siteConfigEnableMiniProgramRealName: { title: '开启小程序/H5 实名认证', group: SITE, desc: '开启后，小程序和 H5 用户须完成实名认证后才能下单，包含商品和陪玩派单' },
  siteConfigEnableAliyunRealName: { title: '开启实名接口核验', group: SITE, desc: '默认开启，使用当前租户选择的接口核验姓名与身份证；关闭后仅校验身份证格式、满18周岁和校验位' },
  siteConfigEnableCancelCompensation: { title: '取消接单炸单补偿', group: SITE, desc: '开启后，打手取消已确认接单时弹窗确认是否炸单并扣款补偿；关闭后直接取消接单，不弹窗也不扣款' },
  copywritingConfigEscortText: nav('护航文字'),
  copywritingConfigCompanionText: nav('陪玩文字'),
  copywritingConfigRankText: nav('排行榜文字'),
  siteConfigMerchantCustomerServiceTitle: { title: '商行咨询入口名称', group: SITE, desc: '首页咨询入口的标题，建议 4 个字；留空显示“商行咨询”' },
  siteConfigMerchantCustomerServiceLink: { title: '商行咨询专用客服链接', group: SITE, desc: '仅用于首页商行咨询；H5 直接跳转，小程序沿用通用企业微信企业 ID，留空使用通用客服' },
  siteConfigMiniProgramCustomerServiceCorpId: { title: '小程序跳转企业微信客服企业ID', group: SITE, desc: '微信小程序打开企业微信客服所需配置' },
  siteConfigMiniProgramCustomerServiceLink: { title: '小程序跳转企业微信客服连接', group: SITE, desc: '微信小程序打开企业微信客服所需配置' },
  siteConfigMiniProgramApplyCustomerServiceLink: { title: '申请陪玩页面小程序专用客服连接', group: SITE, desc: '仅控制小程序申请陪玩页海报按钮，企业 ID 沿用通用小程序企业微信客服配置' },
  appConfigTencentAttributionEnabled: tencent('启用腾讯广告回传'),
  appConfigTencentAttributionAccounts: { title: '腾讯广告回传账号列表', group: APP, desc: '当前租户的腾讯广告账号列表，每笔符合条件的订单向全部已配置账号回传' },
  appConfigEnableIosVirtualPayment: { title: '开启 iOS 虚拟支付', group: APP, desc: '开启后，微信小程序 iOS 用户可选择虚拟支付' },
  appConfigIosVirtualPaymentFeeRate: { title: 'iOS 虚拟支付手续费率', group: APP, desc: 'iOS 虚拟支付在基础金额上增加的手续费百分比，填写 12 表示 12%' },
  siteConfigPublicOrderIpWhitelist: { title: '开放订单接口 IP 白名单', group: SITE, desc: '免登录订单分页接口 IP 白名单，多个 IP 用逗号或换行分隔，支持单个 IP、CIDR 网段或 *；留空禁止访问' },
}

export type ExistingMap = Record<string, Partial<SystemConfig> | undefined>

function serialize(value: unknown, trim: boolean): string {
  if (typeof value === 'boolean') return value ? 'true' : 'false'
  if (value === undefined || value === null) return ''
  if (typeof value === 'object') return JSON.stringify(value)
  return trim ? String(value).trim() : String(value)
}

/** 生成保存单个配置时提交给 /gamer/system-config/createOrUpdate 的参数。 */
export function buildSaveParams(key: string, value: unknown, existing: ExistingMap): SystemConfig {
  const old = existing[key]
  const base = { ...(old?.id ? { id: old.id } : {}), configKey: key } as SystemConfig
  const sys = SYSTEM_META[key]
  if (sys) {
    return { ...base, configValue: serialize(value, false), title: sys.title, ...(sys.group ? { configGroupKey: sys.group[0], configGroupName: sys.group[1] } : {}), description: sys.desc ?? old?.description ?? '' }
  }
  const pageTitle = PAGE_TITLES[key]
  if (pageTitle) {
    const [, groupKey, groupName] = PAGE_GROUPS.find(([prefix]) => key.startsWith(prefix))!
    return { ...base, configValue: serialize(value, true), title: pageTitle, configGroupKey: groupKey, configGroupName: groupName, description: old?.description || `用于客户端${pageTitle}` }
  }
  return { ...base, configValue: serialize(value, false), title: key, description: old?.description ?? '' }
}
