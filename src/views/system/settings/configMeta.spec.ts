import { describe, expect, it } from 'vitest'

import { buildSaveParams } from './configMeta'

const existing = { siteName: { id: 7, configKey: 'siteConfigSiteName', configValue: '旧名', description: '自定义说明' } }

describe('buildSaveParams', () => {
  it('布尔开关保存为字符串 true/false，并带上已有 id', () => {
    const p = buildSaveParams('siteConfigEnableBindMobile', true, { siteConfigEnableBindMobile: { id: 3 } as any })
    expect(p).toMatchObject({ id: 3, configKey: 'siteConfigEnableBindMobile', configValue: 'true' })
    expect(buildSaveParams('siteConfigEnableBindMobile', false, {}).configValue).toBe('false')
  })

  it('原系统配置的实名开关沿用原标题和分组', () => {
    const p = buildSaveParams('siteConfigEnableMiniProgramRealName', true, {})
    expect(p).toMatchObject({ title: '开启小程序/H5 实名认证', configGroupKey: 'siteConfig', configGroupName: '站点配置' })
    expect(p.id).toBeUndefined()
  })

  it('原页面设置的文本项去掉首尾空格，保留已有说明', () => {
    const p = buildSaveParams('siteConfigSiteName', '  傲风俱乐部 ', { siteConfigSiteName: existing.siteName })
    expect(p).toMatchObject({ id: 7, configValue: '傲风俱乐部', title: '网站名称', configGroupKey: 'siteConfig', description: '自定义说明' })
  })

  it('页面设置项没有说明时按原规则生成', () => {
    expect(buildSaveParams('siteConfigBlindBoxAnnouncement', 'x', {}).description).toBe('用于客户端盲盒公告')
  })

  it('导航文案只保留一套规则：前端文案分组', () => {
    expect(buildSaveParams('copywritingConfigEscortText', '护航', {})).toMatchObject({
      title: '护航文字',
      configGroupKey: 'copywritingConfig',
      configGroupName: '前端文案',
      description: '护航文字，用于客户端首页顶部导航',
    })
  })

  it('数字空值保存为空字符串', () => {
    expect(buildSaveParams('serviceConfigWithdrawFeeRate', '', {}).configValue).toBe('')
    expect(buildSaveParams('serviceConfigWithdrawFeeRate', 0.6, {}).configValue).toBe('0.6')
  })

  it('开放订单接口 IP 白名单归属站点配置分组', () => {
    expect(buildSaveParams('siteConfigPublicOrderIpWhitelist', '1.2.3.4\n10.0.0.0/8', {})).toMatchObject({
      title: '开放订单接口 IP 白名单',
      configGroupKey: 'siteConfig',
      configGroupName: '站点配置',
      configValue: '1.2.3.4\n10.0.0.0/8',
    })
  })
})
