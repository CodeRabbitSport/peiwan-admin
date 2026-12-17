import { describe, expect, it } from 'vitest'

import { CATEGORIES, findField, ownedKeys, routeNameOf } from './catalog'

/** 两个旧页面界面上能改的全部配置键（systemconfig/index.vue 模板 + page/Setting.vue SECTION_KEYS）。 */
const LEGACY_SYSTEM = [
  'siteConfigOrderTimeoutTime',
  'withdrawAccountConfigEnableWxFastRefund',
  'siteConfigEnableBindMobile',
  'siteConfigApplyFighterRealName',
  'siteConfigEnableMiniProgramRealName',
  'siteConfigEnableAliyunRealName',
  'siteHistoryAcceptors',
  'siteConfigEnableAlgoCaptcha',
  'siteConfigEnableDispatchingOrder',
  'siteConfigEnableCancelCompensation',
  'siteConfigCustomerServiceLink',
  'siteConfigMerchantCustomerServiceTitle',
  'siteConfigMerchantCustomerServiceLink',
  'siteConfigMiniProgramCustomerServiceCorpId',
  'siteConfigMiniProgramCustomerServiceLink',
  'siteConfigMiniProgramApplyCustomerServiceLink',
  'siteConfigHtmlH5Key',
  'siteConfigPublicOrderIpWhitelist',
  'siteConfigEnableMobileRegion',
  'siteConfigEnableComputerRegion',
  'pointConfigFavorableCommentPointAdd',
  'pointConfigContinuePointAdd',
  'pointConfigComplaintPointSub',
  'pointConfigConsumeAmountPerVote',
  'pointConfigEnableCompanionRank',
  'smsConfigEnableCustomSms',
  'orderNoticeConfigEnablePickOrderSmsNotice',
  'orderNoticeConfigEnableFighterCompleteOrderSmsNotice',
  'notificationConfigIsOrderSubscribeSupported',
  'notificationConfigOrderSubscribeTemplateCode',
  'notificationConfigOrderAcceptedGreeting',
  'copywritingConfigEscortText',
  'copywritingConfigCompanionText',
  'copywritingConfigRankText',
  'serviceConfigWithdrawFeeRate',
  'appConfigEnableAutoPickOrder',
  'appConfigEnableIosVirtualPayment',
  'appConfigIosVirtualPaymentFeeRate',
  'appConfigEnableInvitationMode',
  'appConfigEnableConsumeRank',
  'commissionConfigCommissionRate',
  'appConfigInvitePoster',
  'appConfigTencentAttributionEnabled',
  'appConfigTencentAttributionAccounts',
]
const LEGACY_PAGE = [
  'siteConfigLogoUrl',
  'siteConfigSiteName',
  'siteConfigGlobalProductPlacementMap',
  'siteConfigEnableAssessmentCode',
  'siteConfigAssessmentGroupQrCode',
  'siteConfigEnableIndexDialog',
  'siteConfigIndexDialogContent',
  'siteConfigIndexDialogFrequency',
  'siteConfigEnableEveryEnterIndexDialog',
  'serviceOrderConfigVirtualCount',
  'siteConfigBlindBoxAnnouncement',
  'siteConfigEnableVoiceRoom',
  'decorationConfigThemeColor',
  'decorationConfigThemeTokens',
  'decorationConfigTheme',
  'decorationConfigHomeBackground',
  'decorationConfigHomeCarousel',
  'decorationConfigHomeCustomerService',
  'decorationConfigMineBackground',
  'decorationConfigOrderBackground',
  'decorationConfigRankBackground',
  'decorationConfigApplyBackground',
  'decorationConfigApplyButton',
  'siteConfigCreateOrderContent',
  'siteConfigOrderDetailContent',
  'siteConfigFighterCenterContent',
  'siteConfigClubCenterContent',
  'siteConfigHelpCenterContent',
  'siteConfigUserRegisterAgreementContent',
  'siteConfigPrivacyContent',
  'siteConfigProtectionAgreementContent',
  'siteConfigAboutUsContent',
  'siteConfigEmploymentAgreementContent',
  'siteConfigPickOrderAgreementContent',
  'recycleConfigEnableRecycle',
  'recycleConfigRuleDetail',
  'recycleConfigQrCode',
]

describe('设置中心分类', () => {
  it('两个旧页面的每个配置键都在新分类里，且只出现一次', () => {
    const keys = ownedKeys()
    const legacy = [...new Set([...LEGACY_SYSTEM, ...LEGACY_PAGE])]
    expect(keys.length).toBe(new Set(keys).size)
    expect([...keys].sort()).toEqual(legacy.sort())
  })

  it('除页面装修外都不是低频；页面装修排在最后', () => {
    expect(CATEGORIES.filter(c => c.low).map(c => c.id)).toEqual(['decoration'])
    expect(CATEGORIES.at(-1)!.id).toBe('decoration')
  })

  it('每个分类、每个 Tab 都有内容，分类 id 不重复', () => {
    expect(new Set(CATEGORIES.map(c => c.id)).size).toBe(CATEGORIES.length)
    CATEGORIES.forEach(c => c.tabs.forEach(t => expect(t.fields.length).toBeGreaterThan(0)))
  })

  it('分类 id 与菜单 SQL（p-java/prodScript/settingsCenter）一致，路由名为 Settings + 首字母大写', () => {
    expect(CATEGORIES.map(c => c.id)).toEqual(['order', 'identity', 'money', 'message', 'growth', 'operation', 'content', 'site', 'decoration'])
    expect(routeNameOf('overview')).toBe('SettingsOverview')
    expect(routeNameOf('decoration')).toBe('SettingsDecoration')
  })

  it('首页滚动通知、盲盒公告与旧页面一样用富文本编辑', () => {
    expect(findField('serviceOrderConfigVirtualCount')!.field.type).toBe('richtext')
    expect(findField('siteConfigBlindBoxAnnouncement')!.field.type).toBe('richtext')
  })

  it('按配置键能查到它在哪个分类、哪个 Tab', () => {
    expect(findField('appConfigTencentAttributionAccounts')).toMatchObject({ category: '积分与推广', tab: '广告回传' })
    expect(findField('siteConfigEnableAssessmentCode')).toMatchObject({ category: '实名与考核', tab: '申请考核' })
    expect(findField('siteConfigPublicOrderIpWhitelist')).toMatchObject({ category: '站点与渠道', tab: '开放接口' })
  })
})
