/** 设置中心的分类、Tab 与配置项。合并自 systemconfig/index.vue 与 page/Setting.vue。 */
export type FieldType = 'switch' | 'number' | 'text' | 'textarea' | 'select' | 'image' | 'images' | 'richtext' | 'custom'

export interface Field {
  /** 单个配置键；custom 类型可用 keys 声明它负责的多个键，或不占用配置键（走独立接口） */
  key?: string
  keys?: string[]
  label: string
  desc: string
  type: FieldType
  /** custom 类型对应的组件名，见 fields/ 目录 */
  component?: string
  unit?: string
  min?: number
  max?: number
  precision?: number
  options?: { label: string, value: string }[]
  /** 改完立即保存（开关默认如此），否则显示保存按钮 */
  instant?: boolean
}
export interface Tab { id: string, name: string, fields: Field[] }
export interface Category { id: string, name: string, icon: string, desc: string, low?: boolean, tabs: Tab[] }

const sw = (key: string, label: string, desc: string): Field => ({ key, label, desc, type: 'switch', instant: true })
function num(key: string, label: string, desc: string, unit: string, extra: Partial<Field> = {}): Field {
  return { key, label, desc, type: 'number', unit, min: 0, ...extra }
}
const text = (key: string, label: string, desc: string): Field => ({ key, label, desc, type: 'text' })
const img = (key: string, label: string, desc: string): Field => ({ key, label, desc, type: 'image' })
const rich = (key: string, label: string, desc: string): Field => ({ key, label, desc, type: 'richtext' })
function custom(component: string, label: string, desc: string, keys: string[] = []): Field {
  return { keys, label, desc, type: 'custom', component }
}

export const CATEGORIES: Category[] = [
  { id: 'order', name: '订单与接单', icon: 'ep:document', desc: '下单、接单与区服入口', tabs: [
    { id: 'place', name: '下单规则', fields: [
      custom('OrderTimeoutField', '订单超时时间', '下单后未完成支付的自动关闭时间', ['siteConfigOrderTimeoutTime']),
      sw('siteHistoryAcceptors', '指定陪玩', '允许用户下单时选择历史服务人员'),
    ] },
    { id: 'pickup', name: '接单规则', fields: [
      custom('AutoPickOrderField', '自动接单模式', '开启后同步更新所有用户服务状态', ['appConfigEnableAutoPickOrder']),
      sw('siteConfigEnableAlgoCaptcha', '算术验证码', '接单时启用算术验证码校验'),
      sw('siteConfigEnableDispatchingOrder', '订单列表延迟', '开启接单列表延迟展示'),
      sw('siteConfigEnableCancelCompensation', '取消接单炸单补偿', '开启后，打手取消已确认接单时弹窗确认是否炸单并扣款补偿；关闭后直接取消接单，不弹窗也不扣款'),
    ] },
    { id: 'region', name: '区服入口', fields: [
      sw('siteConfigEnableMobileRegion', '手机端区服', '在客户端展示手机端区服入口；与电脑端至少开启一个'),
      sw('siteConfigEnableComputerRegion', '电脑端区服', '在客户端展示电脑端区服入口；与手机端至少开启一个'),
    ] },
  ] },
  { id: 'identity', name: '实名与考核', icon: 'ep:user', desc: '手机号、实名认证、申请考核', tabs: [
    { id: 'realname', name: '实名认证', fields: [
      sw('siteConfigEnableBindMobile', '强制绑定手机号', '使用业务功能前要求绑定手机号'),
      sw('siteConfigApplyFighterRealName', '打手申请实名认证', '申请打手前必须先通过实名认证'),
      sw('siteConfigEnableMiniProgramRealName', '开启小程序/H5 实名认证', '开启后，小程序和 H5 用户下单前须完成实名认证，包含商品和陪玩派单'),
      sw('siteConfigEnableAliyunRealName', '开启实名接口核验', '开启后使用当前租户选择的接口核验姓名与身份证；关闭后仅校验身份证格式、满 18 周岁和校验位'),
      custom('AliyunRealNameField', '实名认证接口及凭据', '按租户选择阿里云官方接口或便宜接口（云市场），并保存对应凭据'),
    ] },
    { id: 'assessment', name: '申请考核', fields: [
      sw('siteConfigEnableAssessmentCode', '启用考核码', '关闭后申请接单将跳过考核码校验'),
      custom('AssessmentCodeField', '当前考核码', '申请人在考核群里获取，可刷新'),
      img('siteConfigAssessmentGroupQrCode', '考核群二维码', '申请人扫码进入考核群'),
    ] },
  ] },
  { id: 'money', name: '支付与提现', icon: 'ep:wallet', desc: '提现通道、支付费率、分佣', tabs: [
    { id: 'withdraw', name: '提现', fields: [
      sw('withdrawAccountConfigEnableWxFastRefund', '微信极速提现', '开放微信极速提现通道'),
      num('serviceConfigWithdrawFeeRate', '提现手续费率', '陪玩或打手提现时收取的比例', '%', { max: 100, precision: 2 }),
    ] },
    { id: 'payment', name: '支付', fields: [
      sw('appConfigEnableIosVirtualPayment', '开启 iOS 虚拟支付', '微信小程序 iOS 用户可选择虚拟支付'),
      num('appConfigIosVirtualPaymentFeeRate', 'iOS 虚拟支付手续费率', '在基础金额上增加的手续费，填写 12 表示 12%', '%', { max: 100, precision: 2 }),
    ] },
    { id: 'commission', name: '分佣', fields: [
      num('commissionConfigCommissionRate', '分佣比例', '纯利润返给上级的比例', '%', { max: 100, precision: 2 }),
    ] },
  ] },
  { id: 'message', name: '消息与客服', icon: 'ep:chat-dot-round', desc: '短信、微信订阅、欢迎语、客服', tabs: [
    { id: 'sms', name: '短信通知', fields: [
      sw('smsConfigEnableCustomSms', '自定义短信', '使用自定义短信配置'),
      sw('orderNoticeConfigEnablePickOrderSmsNotice', '接单短信提醒', '接单后发送短信提醒'),
      sw('orderNoticeConfigEnableFighterCompleteOrderSmsNotice', '完成订单短信提醒', '打手完成订单后发送短信提醒'),
    ] },
    { id: 'subscribe', name: '微信订阅', fields: [
      sw('notificationConfigIsOrderSubscribeSupported', '开启订单订阅通知', '开启后，用户支付订单时请求微信订阅授权'),
      text('notificationConfigOrderSubscribeTemplateCode', '模板编码', '订单被接单或开始服务后的微信订阅通知模板 ID'),
    ] },
    { id: 'chat', name: '订单聊天', fields: [
      { key: 'notificationConfigOrderAcceptedGreeting', label: '接单欢迎语', desc: '接单后自动发到订单聊天的第一条消息，留空使用默认文案', type: 'textarea' },
    ] },
    { id: 'service', name: '客服入口', fields: [
      { key: 'siteConfigEsportsSystemImages', label: '搭建同款电竞系统图片', desc: '显示在客户端「我的 → 搭建同款电竞系统」页面，按上传顺序展示', type: 'images' },
      text('siteConfigCustomerServiceLink', '客服链接', '客户端通用客服入口跳转地址'),
      text('siteConfigMerchantCustomerServiceTitle', '商行咨询入口名称', '首页咨询入口的标题，建议 4 个字；留空显示“商行咨询”'),
      text('siteConfigMerchantCustomerServiceLink', '商行咨询专用客服链接', '仅用于首页商行咨询；小程序沿用企业微信企业 ID，留空使用通用客服'),
      text('siteConfigMiniProgramCustomerServiceCorpId', '企业微信企业 ID', '小程序客服主体，申请接单客服沿用此配置'),
      text('siteConfigMiniProgramCustomerServiceLink', '小程序企业微信客服链接', '小程序跳转企业微信客服的连接'),
      text('siteConfigMiniProgramApplyCustomerServiceLink', '申请陪玩专用客服链接', '只控制申请陪玩海报上的按钮'),
    ] },
  ] },
  { id: 'growth', name: '积分与推广', icon: 'ep:trophy', desc: '积分、排行榜、邀请、广告回传', tabs: [
    { id: 'points', name: '积分规则', fields: [
      num('pointConfigFavorableCommentPointAdd', '好评加分', '服务获得好评后增加的积分', '分'),
      num('pointConfigContinuePointAdd', '续单加分', '完成续单增加的积分', '分'),
      num('pointConfigComplaintPointSub', '差评减分', '服务获得差评后扣除的积分', '分'),
      num('pointConfigConsumeAmountPerVote', '消费送票金额', '每消费多少金额获得 1 票', '元'),
    ] },
    { id: 'rank', name: '排行榜', fields: [
      num('appConfigFighterRankLimit', '打手榜单展示人数', '流水、接单数、评分、续单率和复购率榜单的返回人数，含总榜；留空默认 10 人，保存后下次请求生效', '人', { min: 1, precision: 0 }),
      sw('pointConfigEnableCompanionRank', '陪玩排行榜', '在客户端展示陪玩排行榜'),
      sw('appConfigEnableConsumeRank', '消费排名', '在客户端展示用户消费排行榜'),
    ] },
    { id: 'invite', name: '邀请推广', fields: [
      sw('appConfigEnableInvitationMode', '邀请模式', '开放用户邀请关系'),
      img('appConfigInvitePoster', '邀请海报', '用户分享邀请时展示的海报'),
    ] },
    { id: 'ads', name: '广告回传', fields: [
      sw('appConfigTencentAttributionEnabled', '启用购买行为回传', '订单支付成功后向已保存的回传账号发送下单和付费行为'),
      custom('TencentAccountsField', '腾讯广告回传账号', '账号名称、DataNexus 密钥、广告账号 ID、数据源 ID、AppID、监控连接', ['appConfigTencentAttributionAccounts']),
    ] },
  ] },
  { id: 'operation', name: '运营与功能', icon: 'ep:grid', desc: '首页弹窗、公告、语音房、回收', tabs: [
    { id: 'dialog', name: '首页弹窗', fields: [
      sw('siteConfigEnableIndexDialog', '启用首页弹窗', '用户进入首页时显示运营弹窗'),
      img('siteConfigIndexDialogContent', '首页弹窗图片', '运营弹窗展示的图片'),
      { key: 'siteConfigIndexDialogFrequency', label: '首页弹窗频率', desc: '同一用户看到弹窗的频次', type: 'select', options: [{ label: '一天只弹一次', value: 'daily' }, { label: '每次进平台都弹', value: 'session' }] },
      sw('siteConfigEnableEveryEnterIndexDialog', '首页选择游戏弹窗频率', '开启后每次进入首页都显示游戏选择'),
    ] },
    { id: 'notice', name: '公告与滚动通知', fields: [
      rich('serviceOrderConfigVirtualCount', '首页滚动通知', '展示在首页游戏分类上方，支持富文本内容'),
      rich('siteConfigBlindBoxAnnouncement', '盲盒公告', '盲盒活动的规则与公告说明'),
    ] },
    { id: 'feature', name: '功能入口', fields: [
      sw('siteConfigEnableVoiceRoom', '语音房功能', '个人中心显示语音房入口'),
      sw('recycleConfigEnableRecycle', '启用回收入口', '开启后首页顶部显示回收入口'),
      img('recycleConfigQrCode', '回收二维码', '用于回收业务联系或收款'),
      rich('recycleConfigRuleDetail', '回收规则详情', '进入回收页后展示的规则说明'),
    ] },
  ] },
  { id: 'content', name: '协议与内容', icon: 'ep:document-copy', desc: '订单页说明、帮助、平台协议', tabs: [
    { id: 'order', name: '订单页内容', fields: [
      rich('siteConfigCreateOrderContent', '下单页面内容', '下单前的说明和注意事项'),
      rich('siteConfigOrderDetailContent', '订单详情页内容', '订单详情中的补充说明'),
    ] },
    { id: 'center', name: '中心与帮助', fields: [
      rich('siteConfigFighterCenterContent', '打手中心页内容', '打手中心的说明内容'),
      rich('siteConfigClubCenterContent', '俱乐部中心页内容', '俱乐部中心的说明内容'),
      rich('siteConfigHelpCenterContent', '帮助中心页内容', '帮助中心的说明内容'),
    ] },
    { id: 'agreement', name: '平台协议', fields: [
      rich('siteConfigUserRegisterAgreementContent', '用户注册协议', '用户注册时展示的协议'),
      rich('siteConfigPrivacyContent', '隐私协议', '平台隐私保护说明'),
      rich('siteConfigProtectionAgreementContent', '未成年人保护', '未成年人保护政策'),
      rich('siteConfigAboutUsContent', '关于我们', '平台介绍与联系信息'),
      rich('siteConfigEmploymentAgreementContent', '入职陪玩协议', '申请成为陪玩时展示的协议'),
      rich('siteConfigPickOrderAgreementContent', '接单规则', '接单服务规则和注意事项'),
    ] },
  ] },
  { id: 'site', name: '站点与渠道', icon: 'ep:link', desc: '站点信息、H5 访问、小程序', tabs: [
    { id: 'info', name: '站点信息', fields: [
      text('siteConfigSiteName', '网站名称', '用于客户端标题与浏览器页签'),
      img('siteConfigLogoUrl', '客户端 LOGO', '建议透明底 PNG，尺寸不小于 256 × 256 px'),
      img('siteConfigGlobalProductPlacementMap', '商品全局底部图', '商品详情页底部的统一宣传图'),
    ] },
    { id: 'h5', name: 'H5 访问', fields: [
      custom('H5LinkField', '微信防红链接', '生成当前租户的 H5 防红访问地址，生成新的会覆盖旧链接', ['siteConfigHtmlH5Key']),
    ] },
    { id: 'mini', name: '小程序', fields: [
      custom('MiniProgramField', '小程序上传与版本', 'AppID、AppSecret、CI 机器人、上传密钥、出口 IP、服务器域名、版本与上传记录'),
    ] },
    { id: 'openapi', name: '开放接口', fields: [
      { key: 'siteConfigPublicOrderIpWhitelist', label: '开放订单接口 IP 白名单', desc: '用于免登录订单分页接口（service-order/public-page、acc-order/public-page）。多个 IP 用逗号或换行分隔，支持单个 IP、CIDR 网段或 *；留空禁止访问', type: 'textarea' },
    ] },
  ] },
  { id: 'decoration', name: '页面装修', icon: 'ep:brush', desc: '主题色、页面图片、导航文案', low: true, tabs: [
    { id: 'theme', name: '主题色', fields: [
      custom('ThemeField', '客户端主题色系', '主题色与完整色系、全局背景图', ['decorationConfigThemeColor', 'decorationConfigThemeTokens', 'decorationConfigTheme']),
      custom('DecorationPreviewField', '手机端预览', '复制预览地址或在新窗口打开'),
    ] },
    { id: 'home', name: '首页', fields: [
      img('decorationConfigHomeBackground', '首页顶部背景图', '首页顶部主视觉'),
      { key: 'decorationConfigHomeCarousel', label: '首页轮播图', desc: '可添加、移除和调整顺序', type: 'images' },
      img('decorationConfigHomeCustomerService', '首页客服图片', '首页客服入口的展示素材'),
      custom('NavTextField', '首页导航文案', '首页顶部护航、陪玩、排行榜入口名称', ['copywritingConfigEscortText', 'copywritingConfigCompanionText', 'copywritingConfigRankText']),
    ] },
    { id: 'pages', name: '其他页面', fields: [
      img('decorationConfigMineBackground', '我的页面背景图', '个人中心顶部背景'),
      img('decorationConfigOrderBackground', '陪玩下单背景图', '快速派单与商品下单页背景，建议 750 × 620 px'),
      img('decorationConfigRankBackground', '排行榜顶部背景图', '排行榜顶部主视觉'),
      img('decorationConfigApplyBackground', '申请接单页背景图', '小程序招募页背景'),
      img('decorationConfigApplyButton', '申请接单按钮图', '小程序招募页申请按钮'),
    ] },
  ] },
]

const keysOf = (f: Field) => f.key ? [f.key] : (f.keys ?? [])

/** 设置中心负责的全部配置键。 */
export function ownedKeys(): string[] {
  return CATEGORIES.flatMap(c => c.tabs.flatMap(t => t.fields.flatMap(keysOf)))
}

/** 查某个配置键在哪个分类、哪个 Tab。 */
export function findField(key: string) {
  for (const c of CATEGORIES) {
    for (const t of c.tabs) {
      const field = t.fields.find(f => keysOf(f).includes(key))
      if (field) return { category: c.name, categoryId: c.id, tab: t.name, tabId: t.id, field }
    }
  }
  return undefined
}

/** 菜单路由名：总览为 SettingsOverview，分类为 Settings + 分类 id 首字母大写，与菜单 SQL 的 component_name 一致。 */
export function routeNameOf(id: 'overview' | string): string {
  return `Settings${id.charAt(0).toUpperCase()}${id.slice(1)}`
}

export type View = { view: 'overview' } | { view: 'category', category: Category, tab: Tab }

/** 菜单参数 → 显示总览还是某分类的某个 Tab。未知分类回到总览，未知 Tab 回到第 1 个。 */
export function resolveView(query: { cat?: unknown, tab?: unknown }): View {
  const category = CATEGORIES.find(c => c.id === query.cat)
  if (!category) return { view: 'overview' }
  return { view: 'category', category, tab: category.tabs.find(t => t.id === query.tab) ?? category.tabs[0] }
}

const PAGE_KEY = /^(?:decorationConfig|recycleConfig|serviceOrderConfig|siteConfig(?:LogoUrl|SiteName|GlobalProductPlacementMap|EnableAssessmentCode|AssessmentGroupQrCode|EnableIndexDialog|IndexDialog|EnableEveryEnterIndexDialog|BlindBox|EnableVoiceRoom|CreateOrder|OrderDetail|FighterCenter|ClubCenter|HelpCenter|UserRegister|Privacy|Protection|AboutUs|Employment|PickOrderAgreement))/
const PAGE_COMPONENTS = ['AssessmentCodeField', 'MiniProgramField', 'ThemeField', 'DecorationPreviewField', 'NavTextField']

/** 合并前在哪个页面，用于「本页位置」。 */
export function originOf(field: Field): '页面设置' | '系统配置' {
  if (field.component && PAGE_COMPONENTS.includes(field.component)) return '页面设置'
  const key = field.key ?? field.keys?.[0] ?? ''
  return PAGE_KEY.test(key) ? '页面设置' : '系统配置'
}
