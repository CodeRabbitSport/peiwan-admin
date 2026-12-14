<script setup lang="ts">
import { ElMessageBox } from 'element-plus'

import { LevelApply_batchUpdateAllUsersServiceStatus } from '@/api/gamer/levelapply'
import { SystemConfigApi } from '@/api/gamer/systemconfig'
import { getTenant } from '@/api/system/tenant'
import UploadImg from '@/components/UploadFile/src/UploadImg.vue'
import UploadImgs from '@/components/UploadFile/src/UploadImgs.vue'
import { getTenantId, getVisitTenantId } from '@/utils/auth'

import { normalizeCarousel } from '../settings/format'
import AliyunRealNameConfig from './components/AliyunRealNameConfig.vue'

defineOptions({ name: 'SystemConfig' })

const message = useMessage()

// 配置键常量
const KEYS = {
  WITHDRAW_ACCOUNT_CONFIG_ENABLE_WX_FAST_REFUND: 'withdrawAccountConfigEnableWxFastRefund',
  SITE_CONFIG_APPLY_FIGHTER_REAL_NAME: 'siteConfigApplyFighterRealName',
  SITE_CONFIG_ENABLE_MINI_PROGRAM_REAL_NAME: 'siteConfigEnableMiniProgramRealName',
  SITE_CONFIG_ENABLE_ALIYUN_REAL_NAME: 'siteConfigEnableAliyunRealName',
  SITE_CONFIG_ENABLE_BIND_MOBILE: 'siteConfigEnableBindMobile',
  SITE_HISTORY_ACCEPTORS: 'siteHistoryAcceptors',
  ENABLE_ALGO_CAPTCHA: 'siteConfigEnableAlgoCaptcha',
  ENABLE_DISPATCH_ORDERLIST: 'siteConfigEnableDispatchingOrder',
  ENABLE_MOBILE_REGION: 'siteConfigEnableMobileRegion',
  ENABLE_COMPUTER_REGION: 'siteConfigEnableComputerRegion',
  // 话题配置
  HOT_TOPIC_LIST: 'topicConfigHotTopicList',
  CUSTOMER_SERVICE_LINK: 'siteConfigCustomerServiceLink',
  ESPORTS_SYSTEM_IMAGES: 'siteConfigEsportsSystemImages',
  MERCHANT_CUSTOMER_SERVICE_LINK: 'siteConfigMerchantCustomerServiceLink',
  MERCHANT_CUSTOMER_SERVICE_TITLE: 'siteConfigMerchantCustomerServiceTitle',
  MINI_PROGRAM_CUSTOMER_SERVICE_CORP_ID: 'siteConfigMiniProgramCustomerServiceCorpId',
  MINI_PROGRAM_CUSTOMER_SERVICE_LINK: 'siteConfigMiniProgramCustomerServiceLink',
  MINI_PROGRAM_APPLY_CUSTOMER_SERVICE_LINK: 'siteConfigMiniProgramApplyCustomerServiceLink',
  // 服务订单配置
  ORDER_VIRTUAL_COUNT: 'serviceOrderConfigVirtualCount',
  // 服务配置
  PICK_ORDER_DEPOSIT: 'serviceConfigPickOrderDeposit',
  DAILY_PICK_ORDER_COUNT: 'serviceConfigDailyPickOrderCount',
  PICK_ORDER_DELAY_TIME: 'serviceConfigPickOrderDelayTime',
  FEE_RATE: 'serviceConfigWithdrawFeeRate',
  ORDER_COMMISSION_RELEASE_TIME: 'serviceConfigOrderCommissionReleaseTime',
  COMMISSION_RATE_ON_TIPS: 'serviceConfigCommissionRateOnTips',
  CAN_CANCEL_ORDER: 'serviceConfigCanCancelOrder',
  CAN_REFUND: 'serviceConfigCanRefundOrder',
  CAN_CHECK_APPLY_REFUND_USER_MOBILE: 'serviceConfigCanCheckApplyRefundUserMobile',
  CAN_CHECK_NOT_REFUND_USER_MOBILE: 'serviceConfigCanCheckNotRefundUserMobile',
  CAN_CHECK_NOT_REFUND_USER_MOBILE_TIME: 'serviceConfigCanCheckNotRefundUserMobileTime',
  CAN_SET_USER_NOTICE: 'serviceConfigCanSetUserNotice',
  DEPOSIT_RETURN_SAFE_DAYS: 'serviceConfigDepositReturnSafeDays',
  RESTRICT_PRODUCT_IDS: 'serviceConfigRestrictProductIds',
  LIMIT_PICK_ORDER_FEE: 'serviceConfigLimitPickOrderFee',
  LIMIT_SAME_TIME_PICK_ORDER_COUNT: 'serviceConfigLimitSameTimePickOrderCount',
  PICK_ORDER_VERIFY: 'serviceConfigPickOrderVerify',
  LIMIT_UPGRADE_PEOPLE_COUNT: 'serviceConfigLimitUpgradePeopleCount',
  ALLOW_RECHARGE_DEPOSIT: 'serviceConfigAllowRechargeDeposit',
  // 积分配置
  FAVORABLE_COMMENT_POINT_ADD: 'pointConfigFavorableCommentPointAdd',
  CONTINUE_POINT_ADD: 'pointConfigContinuePointAdd',
  COMPLAINT_POINT_SUB: 'pointConfigComplaintPointSub',
  CONSUME_AMOUNT_PER_VOTE: 'pointConfigConsumeAmountPerVote',
  ENABLE_COMPANION_RANK: 'pointConfigEnableCompanionRank',
  // 礼物/商品商店配置
  GIFT_COMMISSION_RATE: 'itemShopConfigGiftCommissionRate',
  TOP_CARD_PRICE: 'itemShopConfigTopCardPrice',
  REFRESH_CARD_PRICE: 'itemShopConfigRefreshCardPrice',
  ENABLE_PICK_ORDER_SMS_NOTICE: 'orderNoticeConfigEnablePickOrderSmsNotice',
  ENABLE_FIGHTER_COMPLETE_ORDER_SMS_NOTICE: 'orderNoticeConfigEnableFighterCompleteOrderSmsNotice',
  ENABLE_CUSTOM_SMS: 'smsConfigEnableCustomSms',
  ORDER_SUBSCRIBE_SUPPORTED: 'notificationConfigIsOrderSubscribeSupported',
  ORDER_SUBSCRIBE_TEMPLATE_CODE: 'notificationConfigOrderSubscribeTemplateCode',
  ORDER_ACCEPTED_GREETING: 'notificationConfigOrderAcceptedGreeting',
  // 前端文案配置
  ESCORT_TEXT: 'copywritingConfigEscortText',
  COMPANION_TEXT: 'copywritingConfigCompanionText',
  RANK_TEXT: 'copywritingConfigRankText',
  // 分佣配置
  COMMISSION_RATE: 'commissionConfigCommissionRate',
  // 应用配置
  ENABLE_INVITATION_MODE: 'appConfigEnableInvitationMode',
  ENABLE_CONSUME_RANK: 'appConfigEnableConsumeRank',
  FIGHTER_RANK_LIMIT: 'appConfigFighterRankLimit',
  ENABLE_AUTO_PICK_ORDER: 'appConfigEnableAutoPickOrder',
  ENABLE_IOS_VIRTUAL_PAYMENT: 'appConfigEnableIosVirtualPayment',
  IOS_VIRTUAL_PAYMENT_FEE_RATE: 'appConfigIosVirtualPaymentFeeRate',
  INVITATION_POSTER: 'appConfigInvitePoster',
  TENCENT_ATTRIBUTION_ENABLED: 'appConfigTencentAttributionEnabled',
  TENCENT_ATTRIBUTION_ACCOUNTS: 'appConfigTencentAttributionAccounts',
  TENCENT_ATTRIBUTION_ACCESS_TOKEN: 'appConfigTencentAttributionAccessToken',
  TENCENT_ATTRIBUTION_ACCOUNT_ID: 'appConfigTencentAttributionAccountId',
  TENCENT_ATTRIBUTION_ACTION_SET_ID: 'appConfigTencentAttributionActionSetId',
  TENCENT_ATTRIBUTION_WECHAT_APP_ID: 'appConfigTencentAttributionWechatAppId',
  TENCENT_ATTRIBUTION_MONITOR_KEY: 'appConfigTencentAttributionMonitorKey',
  SITE_CONFIG_HTML_H5_KEY: 'siteConfigHtmlH5Key',
  PUBLIC_ORDER_IP_WHITELIST: 'siteConfigPublicOrderIpWhitelist',
  // 订单超时时间
  ORDER_TIMEOUT_TIME: 'siteConfigOrderTimeoutTime',
} as const

type KeyName = typeof KEYS[keyof typeof KEYS]

// 表单数据
interface HotTopicItem { sort: number, name: string, color: string }
interface TencentAttributionAccount {
  id: string
  name: string
  accessToken: string
  accountId: string
  actionSetId: string
  wechatAppId: string
  monitorKey: string
}
const formData = reactive<any>({
  hotTopicList: [],
  orderVirtualCount: 0,
  pickOrderDeposit: 0,
  dailyPickOrderCount: 0,
  pickOrderDelayTime: 0,
  withdrawFeeRate: 0,
  orderCommissionReleaseTime: 0,
  commissionRateOnTips: 0,
  withdrawAccountConfigEnableWxFastRefund: false,
  siteConfigApplyFighterRealName: false,
  siteConfigEnableMiniProgramRealName: false,
  siteConfigEnableAliyunRealName: true,
  siteConfigEnableBindMobile: false,
  siteHistoryAcceptors: false,
  siteConfigEnableAlgoCaptcha: false,
  siteConfigEnableDispatchingOrder: false,
  siteConfigEnableMobileRegion: true,
  siteConfigEnableComputerRegion: true,
  canCancelOrder: false,
  canRefundOrder: false,
  canCheckApplyRefundUserMobile: false,
  canCheckNotRefundUserMobile: false,
  canCheckNotRefundUserMobileTime: 0,
  canSetUserNotice: false,
  depositReturnSafeDays: 0,
  restrictProductIds: '',
  limitPickOrderFee: 0,
  limitSameTimePickOrderCount: 0,
  pickOrderVerify: false,
  limitUpgradePeopleCount: 0,
  allowRechargeDeposit: false,
  favorableCommentPointAdd: 0,
  continuePointAdd: 0,
  complaintPointSub: 0,
  consumeAmountPerVote: 0,
  enableCompanionRank: false,
  fighterRankLimit: 10 as number | undefined,
  // 礼物/商品商店配置
  giftCommissionRate: 0,
  topCardPrice: 0,
  refreshCardPrice: 0,
  orderNoticeConfigEnablePickOrderSmsNotice: false,
  orderNoticeConfigEnableFighterCompleteOrderSmsNotice: false,
  smsConfigEnableCustomSms: false,
  isOrderSubscribeSupported: false,
  orderSubscribeTemplateCode: '',
  orderAcceptedGreeting: '',
  escortText: '护航',
  companionText: '陪玩',
  rankText: '排行榜',
  // 分佣配置
  commissionRate: 0,
  // 应用配置
  enableInvitationMode: false,
  enableConsumeRank: false,
  enableAutoPickOrder: false,
  enableIosVirtualPayment: false,
  iosVirtualPaymentFeeRate: 0,
  tencentAttributionEnabled: false,
  siteConfigCustomerServiceLink: '',
  siteConfigEsportsSystemImages: [] as string[],
  siteConfigMerchantCustomerServiceLink: '',
  siteConfigMerchantCustomerServiceTitle: '商行咨询',
  siteConfigMiniProgramCustomerServiceCorpId: '',
  siteConfigMiniProgramCustomerServiceLink: '',
  siteConfigMiniProgramApplyCustomerServiceLink: '',
  invitationPoster: '',
  htmlH5Key: '',
  siteConfigPublicOrderIpWhitelist: '',
  // 订单超时时间
  orderTimeoutValue: 15,
  orderTimeoutUnit: 'minute', // minute, hour, day
})

// 当前已有配置映射（key -> id）
const existingIdMap = ref<Record<string, number>>({})

const loadingAll = ref(false)
const activeGroup = ref('service')
const groupSearch = ref('')
const tenantDomain = ref<string>('')
const tencentAccounts = ref<TencentAttributionAccount[]>([])
const savedTencentAccounts = ref<TencentAttributionAccount[]>([])
const activeTencentAccountIds = ref<string[]>([])
const tencentAccountsLoadError = ref(false)

const configGroups = [
  {
    key: 'service',
    title: '服务配置',
    description: '订单、身份与站点功能',
    icon: 'ep:setting',
    count: 15,
    keywords: '订单超时时间 微信提现 绑定手机号 实名认证 阿里云 AccessKey Secret 指定陪玩 验证码 订单延迟 客服链接 商行咨询 申请陪玩客服 企业微信 小程序 防红链接 IP白名单 开放接口',
  },
  {
    key: 'region',
    title: '区服配置',
    description: '客户端区服入口',
    icon: 'ep:monitor',
    count: 2,
    keywords: '手机端 电脑端 区服',
  },
  {
    key: 'point',
    title: '积分配置',
    description: '积分、票数与排行榜',
    icon: 'ep:medal',
    count: 6,
    keywords: '好评加分 续单加分 差评减分 消费送票 陪玩排行榜 打手榜单展示人数 总榜',
  },
  {
    key: 'notification',
    title: '消息通知',
    description: '短信与微信订阅通知',
    icon: 'ep:bell',
    count: 6,
    keywords: '短信 自定义短信 接单提醒 完成订单 微信订阅 开关 模板编码 模板ID 接单欢迎语 订单聊天',
  },

  {
    key: 'app',
    title: '应用配置',
    description: '费率、业务模式与腾讯回传',
    icon: 'ep:operation',
    count: 10,
    keywords: '提现手续费 自动接单 iOS 虚拟支付 iOS手续费率 邀请模式 消费排名 分佣比例 邀请海报 腾讯广告 回传 DataNexus 密钥 监测连接',
  },
]

const filteredGroups = computed(() => {
  const keyword = groupSearch.value.trim().toLowerCase()
  if (!keyword) return configGroups
  return configGroups.filter(group => (
    group.title.toLowerCase().includes(keyword)
    || group.description.toLowerCase().includes(keyword)
    || group.keywords.toLowerCase().includes(keyword)
  ))
})

const currentGroup = computed(() => (
  configGroups.find(group => group.key === activeGroup.value) || configGroups[0]
))
const totalConfigCount = computed(() => (
  configGroups.reduce((sum, group) => sum + group.count, 0)
))

watch(filteredGroups, (groups) => {
  if (groups.length && !groups.some(group => group.key === activeGroup.value)) {
    activeGroup.value = groups[0].key
  }
})

// 工具：字符串转布尔
function toBool(v: string | null | undefined) {
  if (v == null) return false
  const s = String(v).trim().toLowerCase()
  return s === 'true' || s === '1' || s === 'yes' || s === 'on'
}

// 工具：安全 JSON 解析
function safeJsonParse<T>(s: string | null | undefined, def: T): T {
  if (!s) return def
  try {
    return JSON.parse(s) as T
  }
  catch {
    return def
  }
}

const configList = ref<any[]>([])

// 加载租户域名
async function loadTenantDomain() {
  try {
    const tenantId = getTenantId()
    if (tenantId) {
      const tenantData = await getTenant(tenantId)
      if (tenantData?.websites && tenantData.websites.length > 0) {
        tenantDomain.value = tenantData.websites[0]
      }
    }
  }
  catch (error) {
    console.error('获取租户域名失败:', error)
  }
}

// 加载全部配置（分页拉取一页足够）
async function loadAll() {
  loadingAll.value = true
  try {
    // 加载租户域名
    await loadTenantDomain()

    const data = await SystemConfigApi.getSystemConfigPage()
    configList.value = data || []
    formData.siteConfigEnableAliyunRealName = true
    const idMap: Record<string, number> = {}
    configList.value.forEach((item: any) => {
      idMap[item.configKey] = item.id
      switch (item.configKey) {
        case KEYS.HOT_TOPIC_LIST:
          formData.hotTopicList = safeJsonParse<HotTopicItem[]>(item.configValue, [])
          break
        case KEYS.ORDER_VIRTUAL_COUNT:
          formData.orderVirtualCount = Number(item.configValue || 0)
          break
        case KEYS.PICK_ORDER_DEPOSIT:
          formData.pickOrderDeposit = Number(item.configValue || 0)
          break
        case KEYS.DAILY_PICK_ORDER_COUNT:
          formData.dailyPickOrderCount = Number(item.configValue || 0)
          break
        case KEYS.PICK_ORDER_DELAY_TIME:
          formData.pickOrderDelayTime = Number(item.configValue || 0)
          break
        case KEYS.FEE_RATE:
          formData.withdrawFeeRate = Number(item.configValue || 0)
          break
        case KEYS.ORDER_COMMISSION_RELEASE_TIME:
          formData.orderCommissionReleaseTime = Number(item.configValue || 0)
          break
        case KEYS.COMMISSION_RATE_ON_TIPS:
          formData.commissionRateOnTips = Number(item.configValue || 0)
          break
        case KEYS.WITHDRAW_ACCOUNT_CONFIG_ENABLE_WX_FAST_REFUND:
          formData.withdrawAccountConfigEnableWxFastRefund = toBool(item.configValue)
          break
        case KEYS.SITE_CONFIG_APPLY_FIGHTER_REAL_NAME:
          formData.siteConfigApplyFighterRealName = toBool(item.configValue)
          break
        case KEYS.SITE_CONFIG_ENABLE_MINI_PROGRAM_REAL_NAME:
          formData.siteConfigEnableMiniProgramRealName = toBool(item.configValue)
          break
        case KEYS.SITE_CONFIG_ENABLE_ALIYUN_REAL_NAME:
          formData.siteConfigEnableAliyunRealName = item.configValue == null ? true : toBool(item.configValue)
          break
        case KEYS.SITE_CONFIG_ENABLE_BIND_MOBILE:
          formData.siteConfigEnableBindMobile = toBool(item.configValue)
          break
        case KEYS.SITE_HISTORY_ACCEPTORS:
          formData.siteHistoryAcceptors = toBool(item.configValue)
          break
        case KEYS.ENABLE_ALGO_CAPTCHA:
          formData.siteConfigEnableAlgoCaptcha = toBool(item.configValue)
          break
        case KEYS.ENABLE_DISPATCH_ORDERLIST:
          formData.siteConfigEnableDispatchingOrder = toBool(item.configValue)
          break
        case KEYS.ENABLE_MOBILE_REGION:
          formData.siteConfigEnableMobileRegion = item.configValue === '' || toBool(item.configValue)
          break
        case KEYS.ENABLE_COMPUTER_REGION:
          formData.siteConfigEnableComputerRegion = item.configValue === '' || toBool(item.configValue)
          break
        case KEYS.ENABLE_PICK_ORDER_SMS_NOTICE:
          formData.orderNoticeConfigEnablePickOrderSmsNotice = toBool(item.configValue)
          break
        case KEYS.ENABLE_FIGHTER_COMPLETE_ORDER_SMS_NOTICE:
          formData.orderNoticeConfigEnableFighterCompleteOrderSmsNotice = toBool(item.configValue)
          break
        case KEYS.ENABLE_CUSTOM_SMS:
          formData.smsConfigEnableCustomSms = toBool(item.configValue)
          break
        case KEYS.ORDER_SUBSCRIBE_SUPPORTED:
          formData.isOrderSubscribeSupported = toBool(item.configValue)
          break
        case KEYS.ORDER_SUBSCRIBE_TEMPLATE_CODE:
          formData.orderSubscribeTemplateCode = String(item.configValue || '')
          break
        case KEYS.ORDER_ACCEPTED_GREETING:
          formData.orderAcceptedGreeting = String(item.configValue || '')
          break
        case KEYS.ESCORT_TEXT:
          formData.escortText = String(item.configValue || '护航')
          break
        case KEYS.COMPANION_TEXT:
          formData.companionText = String(item.configValue || '陪玩')
          break
        case KEYS.RANK_TEXT:
          formData.rankText = String(item.configValue || '排行榜')
          break
        case KEYS.FIGHTER_RANK_LIMIT: {
          const limit = Number(item.configValue)
          formData.fighterRankLimit = Number.isInteger(limit) && limit > 0 ? limit : 10
          break
        }
        case KEYS.CAN_CANCEL_ORDER:
          formData.canCancelOrder = toBool(item.configValue)
          break
        case KEYS.CAN_REFUND:
          formData.canRefundOrder = toBool(item.configValue)
          break
        case KEYS.CAN_CHECK_APPLY_REFUND_USER_MOBILE:
          formData.canCheckApplyRefundUserMobile = toBool(item.configValue)
          break
        case KEYS.CAN_CHECK_NOT_REFUND_USER_MOBILE:
          formData.canCheckNotRefundUserMobile = toBool(item.configValue)
          break
        case KEYS.CAN_CHECK_NOT_REFUND_USER_MOBILE_TIME:
          formData.canCheckNotRefundUserMobileTime = Number(item.configValue || 0)
          break
        case KEYS.CAN_SET_USER_NOTICE:
          formData.canSetUserNotice = toBool(item.configValue)
          break
        case KEYS.DEPOSIT_RETURN_SAFE_DAYS:
          formData.depositReturnSafeDays = Number(item.configValue || 0)
          break
        case KEYS.RESTRICT_PRODUCT_IDS:
          formData.restrictProductIds = String(item.configValue || '')
          break
        case KEYS.LIMIT_PICK_ORDER_FEE:
          formData.limitPickOrderFee = Number(item.configValue || 0)
          break
        case KEYS.LIMIT_SAME_TIME_PICK_ORDER_COUNT:
          formData.limitSameTimePickOrderCount = Number(item.configValue || 0)
          break
        case KEYS.PICK_ORDER_VERIFY:
          formData.pickOrderVerify = toBool(item.configValue)
          break
        case KEYS.LIMIT_UPGRADE_PEOPLE_COUNT:
          formData.limitUpgradePeopleCount = Number(item.configValue || 0)
          break
        case KEYS.ALLOW_RECHARGE_DEPOSIT:
          formData.allowRechargeDeposit = toBool(item.configValue)
          break
        case KEYS.FAVORABLE_COMMENT_POINT_ADD:
          formData.favorableCommentPointAdd = Number(item.configValue || 0)
          break
        case KEYS.CONTINUE_POINT_ADD:
          formData.continuePointAdd = Number(item.configValue || 0)
          break
        case KEYS.COMPLAINT_POINT_SUB:
          formData.complaintPointSub = Number(item.configValue || 0)
          break
        case KEYS.CONSUME_AMOUNT_PER_VOTE:
          formData.consumeAmountPerVote = Number(item.configValue || 0)
          break
        case KEYS.ENABLE_COMPANION_RANK:
          formData.enableCompanionRank = toBool(item.configValue)
          break
        case KEYS.GIFT_COMMISSION_RATE:
          formData.giftCommissionRate = Number(item.configValue || 0)
          break
        case KEYS.TOP_CARD_PRICE:
          formData.topCardPrice = Number(item.configValue || 0)
          break
        case KEYS.REFRESH_CARD_PRICE:
          formData.refreshCardPrice = Number(item.configValue || 0)
          break
        case KEYS.COMMISSION_RATE:
          formData.commissionRate = Number(item.configValue || 0)
          break
        case KEYS.ENABLE_INVITATION_MODE:
          formData.enableInvitationMode = toBool(item.configValue)
          break
        case KEYS.ENABLE_CONSUME_RANK:
          formData.enableConsumeRank = toBool(item.configValue)
          break
        case KEYS.ENABLE_AUTO_PICK_ORDER:
          formData.enableAutoPickOrder = toBool(item.configValue)
          break
        case KEYS.ENABLE_IOS_VIRTUAL_PAYMENT:
          formData.enableIosVirtualPayment = toBool(item.configValue)
          break
        case KEYS.IOS_VIRTUAL_PAYMENT_FEE_RATE:
          formData.iosVirtualPaymentFeeRate = Number(item.configValue || 0)
          break
        case KEYS.TENCENT_ATTRIBUTION_ENABLED:
          formData.tencentAttributionEnabled = toBool(item.configValue)
          break
        case KEYS.CUSTOMER_SERVICE_LINK:
          formData.siteConfigCustomerServiceLink = String(item.configValue || '')
          break
        case KEYS.ESPORTS_SYSTEM_IMAGES:
          formData.siteConfigEsportsSystemImages = normalizeCarousel(item.configValue)
          break
        case KEYS.MERCHANT_CUSTOMER_SERVICE_LINK:
          formData.siteConfigMerchantCustomerServiceLink = String(item.configValue || '')
          break
        case KEYS.MERCHANT_CUSTOMER_SERVICE_TITLE:
          formData.siteConfigMerchantCustomerServiceTitle = String(item.configValue || '').trim() || '商行咨询'
          break
        case KEYS.MINI_PROGRAM_CUSTOMER_SERVICE_CORP_ID:
          formData.siteConfigMiniProgramCustomerServiceCorpId = String(item.configValue || '')
          break
        case KEYS.MINI_PROGRAM_CUSTOMER_SERVICE_LINK:
          formData.siteConfigMiniProgramCustomerServiceLink = String(item.configValue || '')
          break
        case KEYS.MINI_PROGRAM_APPLY_CUSTOMER_SERVICE_LINK:
          formData.siteConfigMiniProgramApplyCustomerServiceLink = String(item.configValue || '')
          break
        case KEYS.INVITATION_POSTER:
          formData.invitationPoster = String(item.configValue || '')
          break
        case KEYS.SITE_CONFIG_HTML_H5_KEY:
          formData.htmlH5Key = String(item.configValue || '')
          break
        case KEYS.PUBLIC_ORDER_IP_WHITELIST:
          formData.siteConfigPublicOrderIpWhitelist = String(item.configValue || '')
          break
        case KEYS.ORDER_TIMEOUT_TIME: {
          const minutes = Number(item.configValue || 0)
          // 智能转换为合适的单位
          if (minutes === 0) {
            formData.orderTimeoutValue = 0
            formData.orderTimeoutUnit = 'minute'
          }
          else if (minutes % 1440 === 0) {
            // 能被1440整除，转换为天
            formData.orderTimeoutValue = minutes / 1440
            formData.orderTimeoutUnit = 'day'
          }
          else if (minutes % 60 === 0) {
            // 能被60整除，转换为小时
            formData.orderTimeoutValue = minutes / 60
            formData.orderTimeoutUnit = 'hour'
          }
          else {
            // 否则保持分钟
            formData.orderTimeoutValue = minutes
            formData.orderTimeoutUnit = 'minute'
          }
          break
        }
      }
    })
    existingIdMap.value = idMap
    loadTencentAccounts()
  }
  finally {
    loadingAll.value = false
  }
}

// 保存逻辑：根据类型转换成字符串并调用 createOrUpdate
const savingKeys = ref<Set<string>>(new Set())
// 生成随机6位字母和数字组合
function generateRandomKey() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  let result = ''
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return result
}

// 生成并保存H5 Key
async function handleGenerateH5Key() {
  try {
    await ElMessageBox.confirm(
      formData.htmlH5Key ? '已存在微信防红链接，生成新的将覆盖旧的链接。是否继续？' : '确认生成微信防红链接？',
      '提示',
      {
        confirmButtonText: '确认',
        cancelButtonText: '取消',
        type: 'warning',
      },
    )
    const randomKey = generateRandomKey()
    formData.htmlH5Key = randomKey
    await handleSave(KEYS.SITE_CONFIG_HTML_H5_KEY, 'string', randomKey)
  }
  catch {
    // 用户取消操作
  }
}

// 计算完整的H5链接
const fullH5Url = computed(() => {
  if (!formData.htmlH5Key)
    return ''
  const rawDomain = String(tenantDomain.value || window.location.origin).trim()
  const origin = /^https?:\/\//i.test(rawDomain) ? rawDomain : `https://${rawDomain}`
  return `${origin.replace(/\/+$/, '')}/html/${formData.htmlH5Key}`
})

const tencentMonitorTypes = [
  { type: 'click', title: '广告点击', description: '营销载体选择微信小程序；回调参数由腾讯广告替换。', query: 'account_id=__ACCOUNT_ID__&click_id=__CLICK_ID__&click_time=__CLICK_TIME__&wechat_openid=__WECHAT_OPEN_ID__&callback=__CALLBACK__' },
  { type: 'impress', title: '广告曝光', description: '曝光监测需按腾讯广告要求使用新版转化归因。', query: 'account_id=__ACCOUNT_ID__&impression_id=__IMPRESSION_ID__&impression_time=__IMPRESSION_TIME__&callback=__CALLBACK__' },
  { type: 'channel', title: '视频号', description: '营销载体类型选择微信视频号。', query: 'advertiser_id=__ADVERTISER_ID__&adgroup_id=__ADGROUP_ID__&act_type=__ACT_TYPE__&act_id=__ACT_ID__&act_time=__ACT_TIME__&callback=__CALLBACK__' },
] as const

function generateTencentKey() {
  const bytes = new Uint8Array(24)
  window.crypto.getRandomValues(bytes)
  return Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('')
}

function loadTencentAccounts() {
  tencentAccountsLoadError.value = false
  try {
    const stored = configList.value.find((item: any) => item.configKey === KEYS.TENCENT_ATTRIBUTION_ACCOUNTS)
    let accounts: TencentAttributionAccount[]
    if (stored) {
      const parsed = JSON.parse(String(stored.configValue || '[]'))
      if (!Array.isArray(parsed) || parsed.some(item => !item || typeof item !== 'object' || Array.isArray(item)))
        throw new Error('Invalid Tencent account list')
      const ids = new Set<string>()
      accounts = parsed.map((item) => {
        let id = String(item.id || '').trim() || generateTencentKey()
        if (ids.has(id)) id = generateTencentKey()
        ids.add(id)
        return {
          id,
          name: String(item.name || '').trim(),
          accessToken: String(item.accessToken || '').trim(),
          accountId: String(item.accountId || '').trim(),
          actionSetId: String(item.actionSetId || '').trim(),
          wechatAppId: String(item.wechatAppId || '').trim(),
          monitorKey: String(item.monitorKey || '').trim(),
        }
      })
    }
    else {
      const getValue = (key: KeyName) => String(configList.value.find((item: any) => item.configKey === key)?.configValue || '').trim()
      const legacy = {
        id: 'legacy',
        name: '现有回传账号',
        accessToken: getValue(KEYS.TENCENT_ATTRIBUTION_ACCESS_TOKEN),
        accountId: getValue(KEYS.TENCENT_ATTRIBUTION_ACCOUNT_ID),
        actionSetId: getValue(KEYS.TENCENT_ATTRIBUTION_ACTION_SET_ID),
        wechatAppId: getValue(KEYS.TENCENT_ATTRIBUTION_WECHAT_APP_ID),
        monitorKey: getValue(KEYS.TENCENT_ATTRIBUTION_MONITOR_KEY),
      }
      accounts = [legacy.accessToken, legacy.accountId, legacy.actionSetId, legacy.wechatAppId, legacy.monitorKey].some(Boolean) ? [legacy] : []
    }
    tencentAccounts.value = accounts
    savedTencentAccounts.value = accounts.map(account => ({ ...account }))
    const activeIds = activeTencentAccountIds.value.filter(id => accounts.some(account => account.id === id))
    activeTencentAccountIds.value = activeIds.length ? activeIds : accounts.slice(0, 1).map(account => account.id)
  }
  catch {
    tencentAccounts.value = []
    savedTencentAccounts.value = []
    tencentAccountsLoadError.value = true
    message.error('腾讯广告账号列表读取失败，请检查配置格式后刷新')
  }
}

function addTencentAccount() {
  const account: TencentAttributionAccount = {
    id: generateTencentKey(),
    name: '',
    accessToken: '',
    accountId: '',
    actionSetId: '',
    wechatAppId: tencentAccounts.value[0]?.wechatAppId || '',
    monitorKey: generateTencentKey(),
  }
  tencentAccounts.value.push(account)
  activeTencentAccountIds.value.push(account.id)
}

function removeTencentAccount(id: string) {
  tencentAccounts.value = tencentAccounts.value.filter(account => account.id !== id)
  activeTencentAccountIds.value = activeTencentAccountIds.value.filter(activeId => activeId !== id)
}

function isTencentAccountSaved(account: TencentAttributionAccount) {
  return savedTencentAccounts.value.some(saved => JSON.stringify(saved) === JSON.stringify(account))
}

function getTencentMonitorUrl(account: TencentAttributionAccount, type: typeof tencentMonitorTypes[number]) {
  const tenantId = getVisitTenantId() || getTenantId()
  const saved = savedTencentAccounts.value.some(item => item.id === account.id
    && item.accountId === account.accountId.trim() && item.monitorKey === account.monitorKey)
  if (!tenantId || !account.monitorKey || !saved) return ''
  return `https://api.zszs5.cn/app-api/gamer/tencent-attribution/monitor/${tenantId}/${account.monitorKey}/${type.type}?${type.query}`
}

function isPositiveLong(value: string) {
  const normalized = value.replace(/^0+/, '')
  return /^\d+$/.test(value) && normalized.length > 0
    && (normalized.length < 19 || (normalized.length === 19 && normalized <= '9223372036854775807'))
}

async function handleSaveTencentAccounts() {
  if (tencentAccountsLoadError.value) return
  const accounts = tencentAccounts.value.map(account => ({
    ...account,
    name: account.name.trim(),
    accessToken: account.accessToken.trim(),
    accountId: account.accountId.trim(),
    actionSetId: account.actionSetId.trim(),
    wechatAppId: account.wechatAppId.trim(),
    monitorKey: account.monitorKey || generateTencentKey(),
  }))
  const accountIds = new Set<string>()
  const monitorKeys = new Set<string>()
  for (const [index, account] of accounts.entries()) {
    if (!account.accessToken || !isPositiveLong(account.accountId) || !isPositiveLong(account.actionSetId)
      || !/^wx[a-z0-9]{16}$/i.test(account.wechatAppId)) {
      message.warning(`第 ${index + 1} 个回传账号配置不完整或格式不正确，请填写密钥、有效的账号 ID、数据源 ID 和小程序 AppID`)
      activeTencentAccountIds.value = [account.id]
      return
    }
    account.accountId = account.accountId.replace(/^0+/, '')
    account.actionSetId = account.actionSetId.replace(/^0+/, '')
    if (accountIds.has(account.accountId)) {
      message.warning(`腾讯广告账号 ${account.accountId} 重复，请删除重复配置`)
      activeTencentAccountIds.value = [account.id]
      return
    }
    if (!/^[\w-]{16,128}$/.test(account.monitorKey) || monitorKeys.has(account.monitorKey)) {
      message.warning(`第 ${index + 1} 个账号的监控连接密钥无效或重复，请重新生成连接`)
      activeTencentAccountIds.value = [account.id]
      return
    }
    accountIds.add(account.accountId)
    monitorKeys.add(account.monitorKey)
  }
  try {
    await handleSave(KEYS.TENCENT_ATTRIBUTION_ACCOUNTS, 'json', accounts)
    tencentAccounts.value = accounts
    savedTencentAccounts.value = accounts.map(account => ({ ...account }))
  }
  catch {
    message.error('保存腾讯广告回传账号失败，请重试')
  }
}

async function copyTencentMonitorUrl(url: string) {
  try {
    await navigator.clipboard.writeText(url)
    message.success('监控连接已复制')
  }
  catch {
    message.warning('复制失败，请手动复制连接')
  }
}

function handleGenerateTencentMonitorKey(account: TencentAttributionAccount) {
  account.monitorKey = generateTencentKey()
}

async function handleSave(key: KeyName, type: 'json' | 'number' | 'boolean' | 'productIds' | 'string', value: any) {
  // 区服入口开关：必须至少保留一个开启
  if (
    type === 'boolean'
    && value === false
    && (key === KEYS.ENABLE_MOBILE_REGION || key === KEYS.ENABLE_COMPUTER_REGION)
    && !formData[key === KEYS.ENABLE_MOBILE_REGION ? KEYS.ENABLE_COMPUTER_REGION : KEYS.ENABLE_MOBILE_REGION]
  ) {
    formData[key] = true
    message.warning('手机端区服和电脑端区服至少需要开启一个')
    return
  }
  savingKeys.value.add(key)
  try {
    let configValue = ''
    switch (type) {
      case 'json':
        configValue = JSON.stringify(value ?? [])
        break
      case 'number':
        configValue = value === undefined || value === null || value === '' ? '' : String(value)
        break
      case 'boolean':
        configValue = value ? 'true' : 'false'
        break
      case 'productIds':
        configValue = Array.isArray(value) ? value.join(',') : String(value || '')
        // 同步回显
        formData.restrictProductIds = configValue
        break
      case 'string':
        configValue = String(value || '')
        break
    }

    const id = configList.value.find((item: any) => item.configKey === key)?.id

    const isOrderSubscribeConfig = [
      KEYS.ORDER_SUBSCRIBE_SUPPORTED,
      KEYS.ORDER_SUBSCRIBE_TEMPLATE_CODE,
    ].includes(key as typeof KEYS.ORDER_SUBSCRIBE_SUPPORTED | typeof KEYS.ORDER_SUBSCRIBE_TEMPLATE_CODE)
    const isOrderAcceptedGreeting = key === KEYS.ORDER_ACCEPTED_GREETING
    const copywritingTitleMap: Partial<Record<KeyName, string>> = {
      [KEYS.ESCORT_TEXT]: '护航文字',
      [KEYS.COMPANION_TEXT]: '陪玩文字',
      [KEYS.RANK_TEXT]: '排行榜文字',
    }
    const copywritingTitle = copywritingTitleMap[key]
    const customerServiceTitleMap: Partial<Record<KeyName, string>> = {
      [KEYS.ESPORTS_SYSTEM_IMAGES]: '搭建同款电竞系统图片',
      [KEYS.MERCHANT_CUSTOMER_SERVICE_TITLE]: '商行咨询入口名称',
      [KEYS.MERCHANT_CUSTOMER_SERVICE_LINK]: '商行咨询专用客服链接',
      [KEYS.MINI_PROGRAM_CUSTOMER_SERVICE_CORP_ID]: '小程序跳转企业微信客服企业ID',
      [KEYS.MINI_PROGRAM_CUSTOMER_SERVICE_LINK]: '小程序跳转企业微信客服连接',
      [KEYS.MINI_PROGRAM_APPLY_CUSTOMER_SERVICE_LINK]: '申请陪玩页面小程序专用客服连接',
    }
    const customerServiceTitle = customerServiceTitleMap[key]
    const tencentAttributionTitleMap: Partial<Record<KeyName, string>> = {
      [KEYS.TENCENT_ATTRIBUTION_ENABLED]: '启用腾讯广告回传',
      [KEYS.TENCENT_ATTRIBUTION_ACCOUNTS]: '腾讯广告回传账号列表',
      [KEYS.TENCENT_ATTRIBUTION_ACCESS_TOKEN]: 'DataNexus 密钥',
      [KEYS.TENCENT_ATTRIBUTION_ACCOUNT_ID]: '腾讯广告账号 ID',
      [KEYS.TENCENT_ATTRIBUTION_ACTION_SET_ID]: 'DataNexus 数据源 ID',
      [KEYS.TENCENT_ATTRIBUTION_WECHAT_APP_ID]: '微信小程序 AppID',
      [KEYS.TENCENT_ATTRIBUTION_MONITOR_KEY]: '腾讯广告监控连接密钥',
    }
    const tencentAttributionTitle = tencentAttributionTitleMap[key]
    const iosVirtualPaymentTitle = key === KEYS.ENABLE_IOS_VIRTUAL_PAYMENT
      ? '开启 iOS 虚拟支付'
      : ''
    const iosVirtualPaymentFeeTitle = key === KEYS.IOS_VIRTUAL_PAYMENT_FEE_RATE
      ? 'iOS 虚拟支付手续费率'
      : ''
    const realNameTitle = key === KEYS.SITE_CONFIG_ENABLE_MINI_PROGRAM_REAL_NAME
      ? '开启小程序/H5 实名认证'
      : key === KEYS.SITE_CONFIG_ENABLE_ALIYUN_REAL_NAME
        ? '开启阿里云实名'
        : ''
    const publicOrderIpWhitelistTitle = key === KEYS.PUBLIC_ORDER_IP_WHITELIST
      ? '开放订单接口 IP 白名单'
      : ''
    const params: any = {
      title: key === KEYS.ORDER_SUBSCRIBE_SUPPORTED
        ? '启用订单订阅通知'
        : key === KEYS.ORDER_SUBSCRIBE_TEMPLATE_CODE
          ? '模板编码'
          : isOrderAcceptedGreeting
            ? '接单欢迎语'
            : realNameTitle || copywritingTitle || customerServiceTitle || tencentAttributionTitle || iosVirtualPaymentTitle || iosVirtualPaymentFeeTitle || publicOrderIpWhitelistTitle || (key === KEYS.FIGHTER_RANK_LIMIT ? '打手榜单展示人数' : key),
      configKey: key,
      configValue,
    }
    if (key === KEYS.FIGHTER_RANK_LIMIT) {
      params.configGroupKey = 'appConfig'
      params.configGroupName = '应用配置'
      params.description = '当前租户打手、陪玩合并榜单的返回人数，适用于所有排行类型与周期；留空默认 10 人'
    }
    if (isOrderSubscribeConfig) {
      params.configGroupKey = 'notificationConfig'
      params.configGroupName = '消息通知'
      params.description = key === KEYS.ORDER_SUBSCRIBE_SUPPORTED
        ? '开启后，用户支付订单时请求微信订阅授权'
        : '订单被接单或开始服务后的微信公众号订阅通知模板'
    }
    if (realNameTitle) {
      params.configGroupKey = 'siteConfig'
      params.configGroupName = '站点配置'
      params.description = key === KEYS.SITE_CONFIG_ENABLE_ALIYUN_REAL_NAME
        ? '默认开启阿里云姓名与身份证二要素核验；关闭后仅校验身份证格式、满18周岁和校验位'
        : '开启后，小程序和 H5 用户须完成实名认证后才能下单，包含商品和陪玩派单'
    }
    if (isOrderAcceptedGreeting) {
      params.configGroupKey = 'notificationConfig'
      params.configGroupName = '消息通知'
      params.description = '接单后以接单人身份在订单聊天中自动发送的第一条消息，留空使用默认文案'
    }
    if (copywritingTitle) {
      params.configGroupKey = 'copywritingConfig'
      params.configGroupName = '前端文案'
      params.description = `${copywritingTitle}，用于客户端首页顶部导航`
    }
    if (customerServiceTitle) {
      params.configGroupKey = 'siteConfig'
      params.configGroupName = '站点配置'
      params.description = key === KEYS.ESPORTS_SYSTEM_IMAGES
        ? '客户端「我的 → 搭建同款电竞系统」页面展示的图片列表'
        : key === KEYS.MERCHANT_CUSTOMER_SERVICE_TITLE
          ? '首页咨询入口的标题，建议 4 个字；留空显示“商行咨询”'
          : key === KEYS.MERCHANT_CUSTOMER_SERVICE_LINK
            ? '仅用于首页商行咨询；H5 直接跳转，小程序沿用通用企业微信企业 ID，留空使用通用客服'
            : key === KEYS.MINI_PROGRAM_APPLY_CUSTOMER_SERVICE_LINK
              ? '仅控制小程序申请陪玩页海报按钮，企业 ID 沿用通用小程序企业微信客服配置'
              : '微信小程序打开企业微信客服所需配置'
    }
    if (tencentAttributionTitle) {
      params.configGroupKey = 'appConfig'
      params.configGroupName = '应用配置'
      params.description = key === KEYS.TENCENT_ATTRIBUTION_ACCOUNTS
        ? '当前租户的腾讯广告账号列表，每笔符合条件的订单向全部已配置账号回传'
        : key === KEYS.TENCENT_ATTRIBUTION_MONITOR_KEY
          ? '用于区分当前租户的腾讯广告监控回调连接'
          : `${tencentAttributionTitle}，用于腾讯广告小程序购买行为回传`
    }
    if (iosVirtualPaymentTitle) {
      params.configGroupKey = 'appConfig'
      params.configGroupName = '应用配置'
      params.description = '开启后，微信小程序 iOS 用户可选择虚拟支付'
    }
    if (iosVirtualPaymentFeeTitle) {
      params.configGroupKey = 'appConfig'
      params.configGroupName = '应用配置'
      params.description = 'iOS 虚拟支付在基础金额上增加的手续费百分比，填写 12 表示 12%'
    }
    if (publicOrderIpWhitelistTitle) {
      params.configGroupKey = 'siteConfig'
      params.configGroupName = '站点配置'
      params.description = '免登录订单分页接口 IP 白名单，多个 IP 用逗号或换行分隔，支持单个 IP、CIDR 网段或 *；留空禁止访问'
    }
    if (id) {
      params.id = id
    }
    await SystemConfigApi.updateSystem(params)
    message.success('已保存')
    // 首次创建时只刷新配置映射，保留页面其它未保存的修改。
    if (!existingIdMap.value[key]) {
      const configs = await SystemConfigApi.getSystemConfigPage()
      configList.value = configs || []
      existingIdMap.value = Object.fromEntries(configList.value.map((item: any) => [item.configKey, item.id]))
    }
  }
  finally {
    savingKeys.value.delete(key)
  }
}

async function handleSaveOrderSubscribeTemplateCode() {
  formData.orderSubscribeTemplateCode = String(formData.orderSubscribeTemplateCode || '').trim()
  await handleSave(KEYS.ORDER_SUBSCRIBE_TEMPLATE_CODE, 'string', formData.orderSubscribeTemplateCode)
}

const DEFAULT_ORDER_ACCEPTED_GREETING = '板板~很高兴为您服务！现在上游戏加您游戏好友~稍后几分钟辛苦板板查看一下游戏好友申请~'

async function handleSaveOrderAcceptedGreeting() {
  formData.orderAcceptedGreeting = String(formData.orderAcceptedGreeting || '').trim()
  await handleSave(KEYS.ORDER_ACCEPTED_GREETING, 'string', formData.orderAcceptedGreeting)
}

async function handleSaveCopywriting(
  key: KeyName,
  field: 'escortText' | 'companionText' | 'rankText',
) {
  formData[field] = String(formData[field] || '').trim()
  await handleSave(key, 'string', formData[field])
}

// 保存订单超时时间（需要转换单位为分钟）
async function handleSaveOrderTimeout() {
  const value = formData.orderTimeoutValue
  const unit = formData.orderTimeoutUnit

  // 转换为分钟
  let minutes = 0
  switch (unit) {
    case 'minute':
      minutes = value
      break
    case 'hour':
      minutes = value * 60
      break
    case 'day':
      minutes = value * 1440
      break
  }

  await handleSave(KEYS.ORDER_TIMEOUT_TIME, 'number', minutes)
}

// 保存自动接单模式配置并调用批量更新接口
async function handleSaveAutoPickOrder(val: any) {
  await handleSave(KEYS.ENABLE_AUTO_PICK_ORDER, 'boolean', val)
  try {
    await LevelApply_batchUpdateAllUsersServiceStatus()
    message.success('已批量更新所有用户服务状态')
  }
  catch (error) {
    console.error('批量更新用户服务状态失败:', error)
  }
}

// 监听邀请海报变化自动保存
watch(() => formData.invitationPoster, (newVal, oldVal) => {
  if (oldVal !== undefined && newVal !== oldVal) {
    handleSave(KEYS.INVITATION_POSTER, 'number', newVal)
  }
})

onMounted(() => {
  loadAll()
})
</script>

<template>
  <ContentWrap>
    <div class="config-page">
      <header class="config-overview">
        <div>
          <h2>系统配置</h2>
          <p>{{ totalConfigCount }} 项配置，按业务分组管理</p>
        </div>
        <el-button :loading="loadingAll" @click="loadAll">
          <Icon icon="ep:refresh" class="mr-[5px]" />
          重新加载
        </el-button>
      </header>

      <div class="config-workspace">
        <aside class="config-sidebar">
          <nav class="config-nav" aria-label="配置分组">
            <button
              v-for="group in filteredGroups"
              :key="group.key"
              type="button"
              class="config-nav-item"
              :class="{ active: activeGroup === group.key }"
              @click="activeGroup = group.key"
            >
              <span class="config-nav-text">
                <strong>{{ group.title }}</strong>
                <small>{{ group.description }}</small>
              </span>
              <span class="config-nav-count">{{ group.count }}</span>
            </button>
            <el-empty
              v-if="filteredGroups.length === 0"
              description="未找到配置项"
              :image-size="52"
            />
          </nav>
        </aside>

        <main v-loading="loadingAll" class="config-main">
          <div class="config-group-header">
            <div class="config-group-heading">
              <h3>{{ currentGroup.title }}</h3>
              <p>{{ currentGroup.description }}</p>
            </div>
            <span class="config-group-count">{{ currentGroup.count }} 项配置</span>
          </div>

          <el-form :model="formData" class="config-form" label-position="top">
            <section v-if="activeGroup === 'service'" class="config-section">
              <div class="config-section-title">
                <h4>订单与基础功能</h4>
              </div>
              <div class="config-fields">
                <div class="config-field config-field--span-2">
                  <div class="config-field-label">
                    <strong>订单超时时间</strong>
                    <small>下单后未完成支付的自动关闭时间</small>
                  </div>
                  <div class="config-control-row">
                    <el-input-number v-model="formData.orderTimeoutValue" :min="0" :step="1" />
                    <el-select v-model="formData.orderTimeoutUnit" class="time-unit-select">
                      <el-option label="分钟" value="minute" />
                      <el-option label="小时" value="hour" />
                      <el-option label="天" value="day" />
                    </el-select>
                    <el-button
                      type="primary"
                      :loading="savingKeys.has(KEYS.ORDER_TIMEOUT_TIME)"
                      @click="handleSaveOrderTimeout"
                    >
                      保存
                    </el-button>
                  </div>
                </div>

                <div class="config-field config-field--switch">
                  <div class="config-field-label">
                    <strong>微信极速提现</strong>
                    <small>开放微信极速提现通道</small>
                  </div>
                  <el-switch
                    v-model="formData.withdrawAccountConfigEnableWxFastRefund"
                    :loading="savingKeys.has(KEYS.WITHDRAW_ACCOUNT_CONFIG_ENABLE_WX_FAST_REFUND)"
                    @change="(val: any) => handleSave(KEYS.WITHDRAW_ACCOUNT_CONFIG_ENABLE_WX_FAST_REFUND, 'boolean', val)"
                  />
                </div>

                <div class="config-field config-field--switch">
                  <div class="config-field-label">
                    <strong>强制绑定手机号</strong>
                    <small>使用业务功能前要求绑定手机号</small>
                  </div>
                  <el-switch
                    v-model="formData.siteConfigEnableBindMobile"
                    :loading="savingKeys.has(KEYS.SITE_CONFIG_ENABLE_BIND_MOBILE)"
                    @change="(val: any) => handleSave(KEYS.SITE_CONFIG_ENABLE_BIND_MOBILE, 'boolean', val)"
                  />
                </div>

                <div class="config-field config-field--switch">
                  <div class="config-field-label">
                    <strong>打手申请实名认证</strong>
                    <small>申请打手前必须先通过实名认证</small>
                  </div>
                  <el-switch
                    v-model="formData.siteConfigApplyFighterRealName"
                    :loading="savingKeys.has(KEYS.SITE_CONFIG_APPLY_FIGHTER_REAL_NAME)"
                    @change="(val: any) => handleSave(KEYS.SITE_CONFIG_APPLY_FIGHTER_REAL_NAME, 'boolean', val)"
                  />
                </div>

                <div class="config-field config-field--switch">
                  <div class="config-field-label">
                    <strong>开启小程序/H5 实名认证</strong>
                    <small>开启后，小程序和 H5 用户下单前必须完成实名认证，包含商品和陪玩派单</small>
                  </div>
                  <el-switch
                    v-model="formData.siteConfigEnableMiniProgramRealName"
                    :loading="savingKeys.has(KEYS.SITE_CONFIG_ENABLE_MINI_PROGRAM_REAL_NAME)"
                    @change="(val: any) => handleSave(KEYS.SITE_CONFIG_ENABLE_MINI_PROGRAM_REAL_NAME, 'boolean', val)"
                  />
                </div>

                <div class="config-field config-field--switch">
                  <div class="config-field-label">
                    <strong>开启实名接口核验</strong>
                    <small>开启后使用当前租户选择的接口核验姓名与身份证；关闭后仅校验身份证格式、满18周岁和校验位</small>
                  </div>
                  <el-switch
                    v-model="formData.siteConfigEnableAliyunRealName"
                    :loading="savingKeys.has(KEYS.SITE_CONFIG_ENABLE_ALIYUN_REAL_NAME)"
                    @change="(val: any) => handleSave(KEYS.SITE_CONFIG_ENABLE_ALIYUN_REAL_NAME, 'boolean', val)"
                  />
                </div>

                <AliyunRealNameConfig class="config-field--span-2" />

                <div class="config-field config-field--switch">
                  <div class="config-field-label">
                    <strong>指定陪玩</strong>
                    <small>允许用户选择历史服务人员</small>
                  </div>
                  <el-switch
                    v-model="formData.siteHistoryAcceptors"
                    :loading="savingKeys.has(KEYS.SITE_HISTORY_ACCEPTORS)"
                    @change="(val: any) => handleSave(KEYS.SITE_HISTORY_ACCEPTORS, 'boolean', val)"
                  />
                </div>

                <div class="config-field config-field--switch">
                  <div class="config-field-label">
                    <strong>算术验证码</strong>
                    <small>接单时启用算术验证码校验</small>
                  </div>
                  <el-switch
                    v-model="formData.siteConfigEnableAlgoCaptcha"
                    :loading="savingKeys.has(KEYS.ENABLE_ALGO_CAPTCHA)"
                    @change="(val: any) => handleSave(KEYS.ENABLE_ALGO_CAPTCHA, 'boolean', val)"
                  />
                </div>

                <div class="config-field config-field--switch">
                  <div class="config-field-label">
                    <strong>订单列表延迟</strong>
                    <small>开启接单列表延迟展示</small>
                  </div>
                  <el-switch
                    v-model="formData.siteConfigEnableDispatchingOrder"
                    :loading="savingKeys.has(KEYS.ENABLE_DISPATCH_ORDERLIST)"
                    @change="(val: any) => handleSave(KEYS.ENABLE_DISPATCH_ORDERLIST, 'boolean', val)"
                  />
                </div>
              </div>

              <div class="config-section-title config-section-title--secondary">
                <h4>站点链接</h4>
              </div>
              <div class="config-fields config-fields--two">
                <div class="config-field">
                  <div class="config-field-label">
                    <strong>搭建同款电竞系统图片</strong>
                    <small>在客户端「我的 → 搭建同款电竞系统」中按上传顺序展示</small>
                  </div>
                  <UploadImgs
                    v-model="formData.siteConfigEsportsSystemImages"
                    :disabled="savingKeys.has(KEYS.ESPORTS_SYSTEM_IMAGES)"
                    height="80px"
                    width="120px"
                    @update:model-value="(value) => handleSave(KEYS.ESPORTS_SYSTEM_IMAGES, 'json', value)"
                  />
                </div>
                <div class="config-field">
                  <div class="config-field-label">
                    <strong>客服链接</strong>
                    <small>客户端客服入口跳转地址</small>
                  </div>
                  <el-input
                    v-model="formData.siteConfigCustomerServiceLink"
                    placeholder="请输入客服链接"
                    @change="(val: any) => handleSave(KEYS.CUSTOMER_SERVICE_LINK, 'string', val)"
                  />
                </div>
                <div class="config-field">
                  <div class="config-field-label">
                    <strong>商行咨询入口名称</strong>
                    <small>首页咨询入口的标题，建议 4 个字；留空显示“商行咨询”</small>
                  </div>
                  <el-input
                    v-model="formData.siteConfigMerchantCustomerServiceTitle"
                    clearable
                    placeholder="商行咨询"
                    @change="(val: any) => handleSave(KEYS.MERCHANT_CUSTOMER_SERVICE_TITLE, 'string', val)"
                  />
                </div>
                <div class="config-field">
                  <div class="config-field-label">
                    <strong>商行咨询专用客服链接</strong>
                    <small>仅用于首页商行咨询；小程序沿用企业 ID，留空使用通用客服</small>
                  </div>
                  <el-input
                    v-model="formData.siteConfigMerchantCustomerServiceLink"
                    placeholder="请输入商行咨询专用客服链接"
                    @change="(val: any) => handleSave(KEYS.MERCHANT_CUSTOMER_SERVICE_LINK, 'string', val)"
                  />
                </div>
                <div class="config-field">
                  <div class="config-field-label">
                    <strong>小程序跳转企业微信客服连接</strong>
                    <small>填写同一微信客服主体的企业 ID 和客服链接</small>
                  </div>
                  <div class="customer-service-inputs">
                    <el-input
                      v-model="formData.siteConfigMiniProgramCustomerServiceCorpId"
                      placeholder="请输入企业 ID"
                      @change="(val: any) => handleSave(KEYS.MINI_PROGRAM_CUSTOMER_SERVICE_CORP_ID, 'string', val)"
                    />
                    <el-input
                      v-model="formData.siteConfigMiniProgramCustomerServiceLink"
                      placeholder="请输入客服链接"
                      @change="(val: any) => handleSave(KEYS.MINI_PROGRAM_CUSTOMER_SERVICE_LINK, 'string', val)"
                    />
                  </div>
                </div>
                <div class="config-field">
                  <div class="config-field-label">
                    <strong>申请陪玩页面小程序专用客服连接</strong>
                    <small>只控制申请陪玩海报按钮，企业 ID 沿用上方配置</small>
                  </div>
                  <el-input
                    v-model="formData.siteConfigMiniProgramApplyCustomerServiceLink"
                    placeholder="请输入申请陪玩页面专用客服连接"
                    @change="(val: any) => handleSave(KEYS.MINI_PROGRAM_APPLY_CUSTOMER_SERVICE_LINK, 'string', val)"
                  />
                </div>
                <div class="config-field">
                  <div class="config-field-label">
                    <strong>微信防红链接</strong>
                    <small>当前租户的 H5 防红访问地址</small>
                  </div>
                  <div class="config-control-row">
                    <el-input :value="fullH5Url" readonly placeholder="点击生成按钮生成防红链接" />
                    <el-button type="primary" @click="handleGenerateH5Key">
                      生成
                    </el-button>
                  </div>
                </div>
                <div class="config-field">
                  <div class="config-field-label">
                    <strong>开放订单接口 IP 白名单</strong>
                    <small>免登录订单分页接口（service-order/public-page、acc-order/public-page）允许访问的来源 IP，多个用逗号或换行分隔，支持单个 IP、CIDR 网段或 *；留空禁止访问</small>
                  </div>
                  <div class="config-control-row">
                    <el-input
                      v-model="formData.siteConfigPublicOrderIpWhitelist"
                      type="textarea"
                      :rows="3"
                      placeholder="例如：1.2.3.4&#10;10.0.0.0/8"
                    />
                    <el-button
                      type="primary"
                      :loading="savingKeys.has(KEYS.PUBLIC_ORDER_IP_WHITELIST)"
                      @click="handleSave(KEYS.PUBLIC_ORDER_IP_WHITELIST, 'string', formData.siteConfigPublicOrderIpWhitelist)"
                    >
                      保存
                    </el-button>
                  </div>
                </div>
              </div>
            </section>

            <section v-else-if="activeGroup === 'region'" class="config-section">
              <div class="config-section-title">
                <h4>客户端入口</h4>
              </div>
              <div class="config-fields config-fields--two">
                <div class="config-field config-field--switch">
                  <div class="config-field-label">
                    <strong>手机端区服</strong>
                    <small>在客户端展示手机端区服入口</small>
                  </div>
                  <el-switch
                    v-model="formData.siteConfigEnableMobileRegion"
                    :loading="savingKeys.has(KEYS.ENABLE_MOBILE_REGION)"
                    @change="(val: any) => handleSave(KEYS.ENABLE_MOBILE_REGION, 'boolean', val)"
                  />
                </div>
                <div class="config-field config-field--switch">
                  <div class="config-field-label">
                    <strong>电脑端区服</strong>
                    <small>在客户端展示电脑端区服入口</small>
                  </div>
                  <el-switch
                    v-model="formData.siteConfigEnableComputerRegion"
                    :loading="savingKeys.has(KEYS.ENABLE_COMPUTER_REGION)"
                    @change="(val: any) => handleSave(KEYS.ENABLE_COMPUTER_REGION, 'boolean', val)"
                  />
                </div>
              </div>
            </section>

            <section v-else-if="activeGroup === 'point'" class="config-section">
              <div class="config-section-title">
                <h4>积分规则</h4>
              </div>
              <div class="config-fields">
                <div class="config-field">
                  <div class="config-field-label">
                    <strong>好评加分</strong>
                    <small>获得好评时增加的积分</small>
                  </div>
                  <el-input-number
                    v-model="formData.favorableCommentPointAdd"
                    :min="0"
                    :step="1"
                    @change="(val: any) => handleSave(KEYS.FAVORABLE_COMMENT_POINT_ADD, 'number', val)"
                  />
                </div>
                <div class="config-field">
                  <div class="config-field-label">
                    <strong>续单加分</strong>
                    <small>产生续单时增加的积分</small>
                  </div>
                  <el-input-number
                    v-model="formData.continuePointAdd"
                    :min="0"
                    :step="1"
                    @change="(val: any) => handleSave(KEYS.CONTINUE_POINT_ADD, 'number', val)"
                  />
                </div>
                <div class="config-field">
                  <div class="config-field-label">
                    <strong>差评减分</strong>
                    <small>支持填写负数</small>
                  </div>
                  <el-input-number
                    v-model="formData.complaintPointSub"
                    :min="-1000000"
                    :step="1"
                    @change="(val: any) => handleSave(KEYS.COMPLAINT_POINT_SUB, 'number', val)"
                  />
                </div>
                <div class="config-field config-field--span-2">
                  <div class="config-field-label">
                    <strong>消费送票金额</strong>
                    <small>每消费指定金额赠送 1 张票，0 表示关闭</small>
                  </div>
                  <div class="config-number-suffix">
                    <el-input-number
                      v-model="formData.consumeAmountPerVote"
                      :min="0"
                      :precision="2"
                      :step="1"
                      @change="(val: any) => handleSave(KEYS.CONSUME_AMOUNT_PER_VOTE, 'number', val)"
                    />
                    <span>元</span>
                  </div>
                </div>
                <div class="config-field config-field--switch">
                  <div class="config-field-label">
                    <strong>陪玩排行榜</strong>
                    <small>展示陪玩积分排行榜</small>
                  </div>
                  <el-switch
                    v-model="formData.enableCompanionRank"
                    :loading="savingKeys.has(KEYS.ENABLE_COMPANION_RANK)"
                    @change="(val: any) => handleSave(KEYS.ENABLE_COMPANION_RANK, 'boolean', val)"
                  />
                </div>
                <div class="config-field">
                  <div class="config-field-label">
                    <strong>打手榜单展示人数</strong>
                    <small>控制所有排行类型与周期（含总榜）的返回人数，留空默认 10 人</small>
                  </div>
                  <div class="config-field-control config-field-control--inline">
                    <el-input-number
                      v-model="formData.fighterRankLimit"
                      :min="1"
                      :precision="0"
                      :step="1"
                      placeholder="默认 10 人"
                      @change="(val: any) => handleSave(KEYS.FIGHTER_RANK_LIMIT, 'number', val)"
                    />
                    <span>人</span>
                  </div>
                </div>
              </div>
            </section>

            <section v-else-if="activeGroup === 'notification'" class="config-section">
              <div class="config-section-title">
                <h4>短信通知</h4>
              </div>
              <div class="config-fields">
                <div class="config-field config-field--switch">
                  <div class="config-field-label">
                    <strong>自定义短信</strong>
                    <small>关闭时使用系统短信渠道</small>
                  </div>
                  <el-switch
                    v-model="formData.smsConfigEnableCustomSms"
                    :loading="savingKeys.has(KEYS.ENABLE_CUSTOM_SMS)"
                    @change="(val: any) => handleSave(KEYS.ENABLE_CUSTOM_SMS, 'boolean', val)"
                  />
                </div>
                <div class="config-field config-field--switch">
                  <div class="config-field-label">
                    <strong>接单短信提醒</strong>
                    <small>接单后发送短信提醒</small>
                  </div>
                  <el-switch
                    v-model="formData.orderNoticeConfigEnablePickOrderSmsNotice"
                    :loading="savingKeys.has(KEYS.ENABLE_PICK_ORDER_SMS_NOTICE)"
                    @change="(val: any) => handleSave(KEYS.ENABLE_PICK_ORDER_SMS_NOTICE, 'boolean', val)"
                  />
                </div>
                <div class="config-field config-field--switch">
                  <div class="config-field-label">
                    <strong>完成订单短信提醒</strong>
                    <small>打手完成订单后发送短信提醒</small>
                  </div>
                  <el-switch
                    v-model="formData.orderNoticeConfigEnableFighterCompleteOrderSmsNotice"
                    :loading="savingKeys.has(KEYS.ENABLE_FIGHTER_COMPLETE_ORDER_SMS_NOTICE)"
                    @change="(val: any) => handleSave(KEYS.ENABLE_FIGHTER_COMPLETE_ORDER_SMS_NOTICE, 'boolean', val)"
                  />
                </div>
              </div>

              <div class="config-section-title config-section-title--secondary">
                <h4>微信订阅通知</h4>
              </div>
              <div class="config-fields config-fields--one">
                <div class="config-field config-field--switch">
                  <div class="config-field-label">
                    <strong>开启订单订阅通知</strong>
                    <small>开启后，用户支付订单时请求微信订阅授权</small>
                  </div>
                  <el-switch
                    v-model="formData.isOrderSubscribeSupported"
                    :loading="savingKeys.has(KEYS.ORDER_SUBSCRIBE_SUPPORTED)"
                    @change="(val: any) => handleSave(KEYS.ORDER_SUBSCRIBE_SUPPORTED, 'boolean', val)"
                  />
                </div>
                <div class="config-field">
                  <div class="config-field-label">
                    <div class="config-label-line">
                      <strong>模板编码</strong>
                      <span class="config-field-note">按租户生效</span>
                    </div>
                    <small>订单被接单或开始服务后，公众号向下单用户发送订阅通知</small>
                  </div>
                  <div class="config-control-row config-control-row--template">
                    <el-input
                      v-model="formData.orderSubscribeTemplateCode"
                      clearable
                      placeholder="请输入微信公众号订阅通知模板 ID"
                      @keyup.enter="handleSaveOrderSubscribeTemplateCode"
                    />
                    <el-button
                      type="primary"
                      :loading="savingKeys.has(KEYS.ORDER_SUBSCRIBE_TEMPLATE_CODE)"
                      @click="handleSaveOrderSubscribeTemplateCode"
                    >
                      保存
                    </el-button>
                  </div>
                </div>
              </div>

              <div class="config-section-title config-section-title--secondary">
                <h4>订单聊天</h4>
              </div>
              <div class="config-fields config-fields--one">
                <div class="config-field">
                  <div class="config-field-label">
                    <div class="config-label-line">
                      <strong>接单欢迎语</strong>
                      <span class="config-field-note">按租户生效</span>
                    </div>
                    <small>打手/陪玩接单后，以接单人身份在订单聊天中自动发送；留空使用默认文案</small>
                  </div>
                  <div class="config-control-row config-control-row--template">
                    <el-input
                      v-model="formData.orderAcceptedGreeting"
                      type="textarea"
                      :rows="3"
                      maxlength="500"
                      show-word-limit
                      :placeholder="DEFAULT_ORDER_ACCEPTED_GREETING"
                    />
                    <el-button
                      type="primary"
                      :loading="savingKeys.has(KEYS.ORDER_ACCEPTED_GREETING)"
                      @click="handleSaveOrderAcceptedGreeting"
                    >
                      保存
                    </el-button>
                  </div>
                </div>
              </div>
            </section>

            <section v-else-if="activeGroup === 'copywriting'" class="config-section">
              <div class="config-section-title">
                <h4>首页顶部导航</h4>
              </div>
              <div class="config-fields">
                <div class="config-field">
                  <div class="config-field-label">
                    <strong>护航文字</strong>
                    <small>首页护航入口的显示名称</small>
                  </div>
                  <div class="config-control-row">
                    <el-input
                      v-model="formData.escortText"
                      maxlength="4"
                      show-word-limit
                      placeholder="护航"
                      @keyup.enter="handleSaveCopywriting(KEYS.ESCORT_TEXT, 'escortText')"
                    />
                    <el-button
                      type="primary"
                      :loading="savingKeys.has(KEYS.ESCORT_TEXT)"
                      @click="handleSaveCopywriting(KEYS.ESCORT_TEXT, 'escortText')"
                    >
                      保存
                    </el-button>
                  </div>
                </div>
                <div class="config-field">
                  <div class="config-field-label">
                    <strong>陪玩文字</strong>
                    <small>首页陪玩入口的显示名称</small>
                  </div>
                  <div class="config-control-row">
                    <el-input
                      v-model="formData.companionText"
                      maxlength="4"
                      show-word-limit
                      placeholder="陪玩"
                      @keyup.enter="handleSaveCopywriting(KEYS.COMPANION_TEXT, 'companionText')"
                    />
                    <el-button
                      type="primary"
                      :loading="savingKeys.has(KEYS.COMPANION_TEXT)"
                      @click="handleSaveCopywriting(KEYS.COMPANION_TEXT, 'companionText')"
                    >
                      保存
                    </el-button>
                  </div>
                </div>
                <div class="config-field">
                  <div class="config-field-label">
                    <strong>排行榜文字</strong>
                    <small>首页排行榜入口的显示名称</small>
                  </div>
                  <div class="config-control-row">
                    <el-input
                      v-model="formData.rankText"
                      maxlength="4"
                      show-word-limit
                      placeholder="排行榜"
                      @keyup.enter="handleSaveCopywriting(KEYS.RANK_TEXT, 'rankText')"
                    />
                    <el-button
                      type="primary"
                      :loading="savingKeys.has(KEYS.RANK_TEXT)"
                      @click="handleSaveCopywriting(KEYS.RANK_TEXT, 'rankText')"
                    >
                      保存
                    </el-button>
                  </div>
                </div>
              </div>
            </section>

            <section v-else-if="activeGroup === 'app'" class="config-section">
              <div class="config-section-title">
                <h4>业务模式与费率</h4>
              </div>
              <div class="config-fields">
                <div class="config-field">
                  <div class="config-field-label">
                    <strong>提现手续费率</strong>
                    <small>陪玩或打手提现时使用的费率</small>
                  </div>
                  <div class="config-number-suffix">
                    <el-input-number
                      v-model="formData.withdrawFeeRate"
                      :min="0"
                      :max="100"
                      @change="(val: any) => handleSave(KEYS.FEE_RATE, 'number', val)"
                    />
                    <span>%</span>
                  </div>
                </div>
                <div class="config-field config-field--switch">
                  <div class="config-field-label">
                    <strong>自动接单模式</strong>
                    <small>开启后同步更新用户服务状态</small>
                  </div>
                  <el-switch
                    v-model="formData.enableAutoPickOrder"
                    :loading="savingKeys.has(KEYS.ENABLE_AUTO_PICK_ORDER)"
                    @change="handleSaveAutoPickOrder"
                  />
                </div>
                <div class="config-field config-field--switch">
                  <div class="config-field-label">
                    <strong>开启 iOS 虚拟支付</strong>
                    <small>开启后，微信小程序 iOS 用户可选择虚拟支付</small>
                  </div>
                  <el-switch
                    v-model="formData.enableIosVirtualPayment"
                    :loading="savingKeys.has(KEYS.ENABLE_IOS_VIRTUAL_PAYMENT)"
                    @change="(val: any) => handleSave(KEYS.ENABLE_IOS_VIRTUAL_PAYMENT, 'boolean', val)"
                  />
                </div>
                <div class="config-field">
                  <div class="config-field-label">
                    <strong>iOS 虚拟支付手续费率</strong>
                    <small>iOS 用户虚拟支付时，在基础金额上增加的手续费</small>
                  </div>
                  <div class="config-number-suffix">
                    <el-input-number
                      v-model="formData.iosVirtualPaymentFeeRate"
                      :min="0"
                      :max="100"
                      :step="0.01"
                      :precision="2"
                      @change="(val: any) => handleSave(KEYS.IOS_VIRTUAL_PAYMENT_FEE_RATE, 'number', val)"
                    />
                    <span>%</span>
                  </div>
                </div>
                <div class="config-field config-field--switch">
                  <div class="config-field-label">
                    <strong>邀请模式</strong>
                    <small>开放用户邀请关系</small>
                  </div>
                  <el-switch
                    v-model="formData.enableInvitationMode"
                    :loading="savingKeys.has(KEYS.ENABLE_INVITATION_MODE)"
                    @change="(val: any) => handleSave(KEYS.ENABLE_INVITATION_MODE, 'boolean', val)"
                  />
                </div>
                <div class="config-field config-field--switch">
                  <div class="config-field-label">
                    <strong>消费排名</strong>
                    <small>展示用户消费排行榜</small>
                  </div>
                  <el-switch
                    v-model="formData.enableConsumeRank"
                    :loading="savingKeys.has(KEYS.ENABLE_CONSUME_RANK)"
                    @change="(val: any) => handleSave(KEYS.ENABLE_CONSUME_RANK, 'boolean', val)"
                  />
                </div>
                <div class="config-field">
                  <div class="config-field-label">
                    <strong>分佣比例</strong>
                    <small>纯利润返给上级的比例</small>
                  </div>
                  <div class="config-number-suffix">
                    <el-input-number
                      v-model="formData.commissionRate"
                      :min="0"
                      :max="100"
                      :step="1"
                      @change="(val: any) => handleSave(KEYS.COMMISSION_RATE, 'number', val)"
                    />
                    <span>%</span>
                  </div>
                </div>
                <div class="config-field config-field--poster">
                  <div class="config-field-label">
                    <strong>邀请海报</strong>
                    <small>用户分享邀请时展示的海报</small>
                  </div>
                  <UploadImg v-model="formData.invitationPoster" height="160px" width="120px" />
                </div>
              </div>

              <div class="config-section-title config-section-title--secondary tencent-account-toolbar">
                <h4>腾讯广告回传</h4>
                <div>
                  <el-button
                    :disabled="loadingAll || tencentAccountsLoadError || savingKeys.has(KEYS.TENCENT_ATTRIBUTION_ACCOUNTS)"
                    @click="addTencentAccount"
                  >
                    添加回传账号
                  </el-button>
                  <el-button
                    type="primary"
                    :disabled="loadingAll || tencentAccountsLoadError"
                    :loading="savingKeys.has(KEYS.TENCENT_ATTRIBUTION_ACCOUNTS)"
                    @click="handleSaveTencentAccounts"
                  >
                    保存账号配置
                  </el-button>
                </div>
              </div>
              <div class="config-fields config-fields--one">
                <div class="config-field config-field--switch">
                  <div class="config-field-label">
                    <strong>启用购买行为回传</strong>
                    <small>带腾讯广告点击参数的订单支付成功后，向当前租户全部已保存账号回传下单和付费行为。</small>
                  </div>
                  <el-switch
                    v-model="formData.tencentAttributionEnabled"
                    :loading="savingKeys.has(KEYS.TENCENT_ATTRIBUTION_ENABLED)"
                    @change="(val: any) => handleSave(KEYS.TENCENT_ATTRIBUTION_ENABLED, 'boolean', val)"
                  />
                </div>
              </div>
              <p class="config-field-note">
                已保存 {{ savedTencentAccounts.length }} 个回传账号。添加、修改、删除账号或重新生成连接后，点击“保存账号配置”生效。
              </p>
              <el-alert
                v-if="tencentAccountsLoadError"
                title="回传账号配置格式有误，请检查配置后刷新页面。"
                type="error"
                :closable="false"
              />
              <el-empty v-else-if="!tencentAccounts.length" description="暂无回传账号，点击上方按钮添加" :image-size="80" />
              <el-collapse v-else v-model="activeTencentAccountIds" class="tencent-accounts">
                <el-collapse-item v-for="account in tencentAccounts" :key="account.id" :name="account.id">
                  <template #title>
                    <div class="tencent-account-heading">
                      <strong>{{ account.name || '未命名账号' }}</strong>
                      <span>{{ account.accountId || '待填写账号 ID' }}</span>
                      <el-tag :type="isTencentAccountSaved(account) ? 'success' : 'warning'" size="small">
                        {{ isTencentAccountSaved(account) ? '已保存' : '未保存' }}
                      </el-tag>
                    </div>
                  </template>
                  <div class="tencent-account-actions">
                    <el-button
                      type="danger"
                      plain
                      :disabled="savingKeys.has(KEYS.TENCENT_ATTRIBUTION_ACCOUNTS)"
                      @click="removeTencentAccount(account.id)"
                    >
                      删除账号
                    </el-button>
                  </div>
                  <div class="config-fields">
                    <div class="config-field">
                      <div class="config-field-label">
                        <strong>账号名称</strong>
                        <small>用于区分多个投放账号，可选填。</small>
                      </div>
                      <el-input v-model="account.name" maxlength="60" clearable placeholder="例如：投放账号一" :disabled="savingKeys.has(KEYS.TENCENT_ATTRIBUTION_ACCOUNTS)" />
                    </div>
                    <div class="config-field">
                      <div class="config-field-label">
                        <strong>DataNexus 密钥</strong>
                        <small>此账号数据源列表中“查看密钥”获取的 access_token。</small>
                      </div>
                      <el-input v-model="account.accessToken" type="password" show-password clearable placeholder="请输入此账号的数据源密钥" :disabled="savingKeys.has(KEYS.TENCENT_ATTRIBUTION_ACCOUNTS)" />
                    </div>
                    <div class="config-field">
                      <div class="config-field-label">
                        <strong>腾讯广告账号 ID</strong>
                        <small>推广账号 ID 或 DataNexus 账号 ID。</small>
                      </div>
                      <el-input v-model="account.accountId" maxlength="32" clearable placeholder="请输入 account_id" :disabled="savingKeys.has(KEYS.TENCENT_ATTRIBUTION_ACCOUNTS)" />
                    </div>
                    <div class="config-field">
                      <div class="config-field-label">
                        <strong>DataNexus 数据源 ID</strong>
                        <small>此账号微信小程序数据源的 user_action_set_id。</small>
                      </div>
                      <el-input v-model="account.actionSetId" maxlength="32" clearable placeholder="请输入 user_action_set_id" :disabled="savingKeys.has(KEYS.TENCENT_ATTRIBUTION_ACCOUNTS)" />
                    </div>
                    <div class="config-field">
                      <div class="config-field-label">
                        <strong>微信小程序 AppID</strong>
                        <small>必须是用户登录的小程序，并已在此账号数据源中完成授权。</small>
                      </div>
                      <el-input v-model="account.wechatAppId" maxlength="64" clearable placeholder="请输入小程序 AppID" :disabled="savingKeys.has(KEYS.TENCENT_ATTRIBUTION_ACCOUNTS)" />
                    </div>
                    <div class="config-field">
                      <div class="config-field-label">
                        <strong>监控连接密钥</strong>
                        <small>每个账号使用独立连接；重新生成并保存后，此账号旧连接失效。</small>
                      </div>
                      <el-button type="primary" plain :disabled="savingKeys.has(KEYS.TENCENT_ATTRIBUTION_ACCOUNTS)" @click="handleGenerateTencentMonitorKey(account)">
                        {{ account.monitorKey ? '重新生成连接' : '生成监控连接' }}
                      </el-button>
                    </div>
                  </div>
                  <div class="config-section-title">
                    <h4>此账号的 DataNexus 监控连接</h4>
                  </div>
                  <p class="config-field-note">
                    将对应连接粘贴到此账号 DataNexus“数据监测 → 广告效果监测”。连接区分当前租户和回传账号。
                  </p>
                  <div v-if="getTencentMonitorUrl(account, tencentMonitorTypes[0])" class="config-fields config-fields--one">
                    <div v-for="monitor in tencentMonitorTypes" :key="monitor.type" class="config-field">
                      <div class="config-field-label">
                        <strong>{{ monitor.title }}</strong>
                        <small>{{ monitor.description }}</small>
                      </div>
                      <div class="config-control-row">
                        <el-input :model-value="getTencentMonitorUrl(account, monitor)" readonly />
                        <el-button type="primary" @click="copyTencentMonitorUrl(getTencentMonitorUrl(account, monitor))">
                          复制
                        </el-button>
                      </div>
                    </div>
                  </div>
                  <el-alert v-else title="请先保存账号配置，保存后显示此账号的监控连接。" type="info" :closable="false" />
                </el-collapse-item>
              </el-collapse>
            </section>
          </el-form>
        </main>
      </div>
    </div>
  </ContentWrap>
</template>

<style lang="scss" scoped>
.config-page {
  color: var(--el-text-color-primary);
}

.config-overview {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 54px;
  padding: 0 2px 18px;

  h2,
  p {
    margin: 0;
  }

  h2 {
    font-size: 20px;
    font-weight: 600;
    line-height: 28px;
  }

  p {
    margin-top: 4px;
    color: var(--el-text-color-secondary);
    font-size: 13px;
  }
}

.config-workspace {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr);
  min-height: 650px;
  overflow: hidden;
  border: 1px solid var(--el-border-color-light);
  border-radius: 4px;
  background: var(--el-bg-color);
}

.config-sidebar {
  border-right: 1px solid var(--el-border-color-light);
  background: var(--el-fill-color-extra-light);
}

.config-search {
  padding: 16px 14px 12px;
}

.config-nav {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 0 8px 16px;
}

.config-nav-item {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  width: 100%;
  min-height: 56px;
  padding: 8px 12px;
  border: 0;
  border-radius: 2px;
  color: var(--el-text-color-regular);
  text-align: left;
  background: transparent;
  cursor: pointer;
  transition:
    color 0.16s ease,
    background-color 0.16s ease;

  &:hover {
    background: var(--el-fill-color-light);
  }

  &.active {
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);

    &::before {
      position: absolute;
      top: 0;
      bottom: 0;
      left: 0;
      width: 2px;
      background: var(--el-color-primary);
      content: '';
    }
  }
}

.config-nav-text {
  min-width: 0;
  padding-left: 0;

  strong,
  small {
    display: block;
    overflow: hidden;
    letter-spacing: 0;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  strong {
    font-size: 14px;
    font-weight: 500;
    line-height: 20px;
  }

  small {
    margin-top: 2px;
    color: var(--el-text-color-secondary);
    font-size: 12px;
    line-height: 17px;
  }
}

.config-nav-count {
  min-width: 20px;
  color: var(--el-text-color-secondary);
  font-size: 11px;
  text-align: right;
}

.config-main {
  min-width: 0;
  background: var(--el-bg-color);
}

.config-group-header {
  position: sticky;
  z-index: 3;
  top: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 76px;
  padding: 14px 22px;
  border-bottom: 1px solid var(--el-border-color-lighter);
  background: var(--el-bg-color);
}

.config-group-heading {
  h3,
  p {
    margin: 0;
  }

  h3 {
    font-size: 17px;
    font-weight: 600;
    line-height: 24px;
  }

  p {
    margin-top: 2px;
    color: var(--el-text-color-secondary);
    font-size: 12px;
    line-height: 18px;
  }
}

.config-group-count,
.config-field-note {
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.config-form {
  padding: 0 22px 32px;
}

.config-section-title {
  padding: 24px 0 12px;

  h4 {
    margin: 0;
    font-size: 14px;
    font-weight: 600;
    line-height: 22px;
  }

  &--secondary {
    padding-top: 28px;
  }
}

.config-fields {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  overflow: hidden;
  border-top: 1px solid var(--el-border-color-lighter);
  border-left: 1px solid var(--el-border-color-lighter);
  border-radius: 5px;

  &--two {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  &--one {
    grid-template-columns: minmax(0, 1fr);
  }
}

.tencent-account-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;

  > div {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  :deep(.el-button + .el-button) {
    margin-left: 0;
  }
}

.tencent-accounts {
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 5px;

  :deep(.el-collapse-item__header) {
    padding: 0 18px;
  }

  :deep(.el-collapse-item__wrap) {
    padding: 0 18px;
  }
}

.tencent-account-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;

  span {
    color: var(--el-text-color-secondary);
  }
}

.tencent-account-actions {
  display: flex;
  justify-content: flex-end;
  margin: 12px 0;
}

.config-field {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-width: 0;
  min-height: 128px;
  padding: 18px;
  border-right: 1px solid var(--el-border-color-lighter);
  border-bottom: 1px solid var(--el-border-color-lighter);
  background: var(--el-bg-color);

  &--span-2 {
    grid-column: span 2;
  }

  &--switch {
    flex-direction: row;
    align-items: center;
    gap: 18px;
  }

  &--poster {
    min-height: 238px;
  }

  :deep(.el-input-number) {
    width: min(100%, 240px);
  }
}

.config-field-label {
  min-width: 0;
  margin-bottom: 16px;

  strong,
  small {
    display: block;
    letter-spacing: 0;
  }

  strong {
    font-size: 14px;
    font-weight: 500;
    line-height: 21px;
  }

  small {
    margin-top: 4px;
    color: var(--el-text-color-secondary);
    font-size: 12px;
    line-height: 18px;
  }
}

.config-field--switch .config-field-label {
  margin-bottom: 0;
}

.config-label-line {
  display: flex;
  align-items: center;
  gap: 8px;
}

.config-control-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;

  :deep(.el-input),
  :deep(.el-input-number) {
    flex: 1;
    min-width: 0;
  }

  &--template {
    max-width: 760px;
  }
}

.customer-service-inputs {
  display: grid;
  gap: 8px;
}

.time-unit-select {
  width: 100px;
  flex: 0 0 100px;
}

.config-number-suffix {
  display: flex;
  align-items: center;
  gap: 8px;

  span {
    color: var(--el-text-color-secondary);
    font-size: 13px;
  }
}

@media (max-width: 1200px) {
  .config-fields {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .config-fields--one {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 900px) {
  .config-workspace {
    grid-template-columns: 1fr;
  }

  .config-sidebar {
    border-right: 0;
    border-bottom: 1px solid var(--el-border-color-light);
  }

  .config-nav {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .config-group-header {
    position: static;
  }
}

@media (max-width: 640px) {
  .config-overview {
    align-items: stretch;
    flex-direction: column;
    gap: 12px;
  }

  .config-nav,
  .config-fields,
  .config-fields--two {
    grid-template-columns: minmax(0, 1fr);
  }

  .config-field--span-2 {
    grid-column: span 1;
  }

  .config-form {
    padding: 0 14px 24px;
  }

  .config-control-row {
    align-items: stretch;
    flex-wrap: wrap;

    :deep(.el-input),
    :deep(.el-input-number) {
      flex-basis: calc(100% - 108px);
    }
  }
}
</style>
