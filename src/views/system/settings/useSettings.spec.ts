import { describe, expect, it, vi } from 'vitest'

import { createSettings } from './useSettings'

function fakeApi(list: any[]) {
  const saved: any[] = []
  return {
    saved,
    api: {
      list: vi.fn(async () => list),
      update: vi.fn(async (p: any) => { saved.push(p) }),
    },
  }
}

describe('createSettings', () => {
  it('加载后按字段类型转换：开关为布尔、数字为数字、其余为字符串', async () => {
    const { api } = fakeApi([
      { id: 1, configKey: 'siteHistoryAcceptors', configValue: 'true' },
      { id: 2, configKey: 'serviceConfigWithdrawFeeRate', configValue: '0.6' },
      { id: 3, configKey: 'siteConfigSiteName', configValue: '傲风俱乐部' },
    ])
    const s = createSettings(api)
    await s.load()
    expect(s.values.siteHistoryAcceptors).toBe(true)
    expect(s.values.serviceConfigWithdrawFeeRate).toBe(0.6)
    expect(s.values.siteConfigSiteName).toBe('傲风俱乐部')
  })

  it('没配置过的键用旧页面的默认值', async () => {
    const s = createSettings(fakeApi([]).api)
    await s.load()
    expect(s.values.siteConfigEnableAliyunRealName).toBe(true)
    expect(s.values.siteConfigEnableAssessmentCode).toBe(true)
    expect(s.values.siteConfigIndexDialogFrequency).toBe('daily')
    expect(s.values.siteHistoryAcceptors).toBe(false)
  })

  it('轮播图读成数组，保存为 JSON；首页客服图片默认用内置图', async () => {
    const { api, saved } = fakeApi([{ id: 5, configKey: 'decorationConfigHomeCarousel', configValue: '["a","b"]' }])
    const s = createSettings(api)
    await s.load()
    expect(s.values.decorationConfigHomeCarousel).toEqual(['a', 'b'])
    expect(s.values.decorationConfigHomeCustomerService).toMatch(/customer-service\.png$/)
    await s.save('decorationConfigHomeCarousel', ['c'])
    expect(saved[0].configValue).toBe('["c"]')
  })

  it('保存时带上已有 id，并更新本地值', async () => {
    const { api, saved } = fakeApi([{ id: 9, configKey: 'siteConfigEnableAlgoCaptcha', configValue: 'false' }])
    const s = createSettings(api)
    await s.load()
    expect(await s.save('siteConfigEnableAlgoCaptcha', true)).toBe(true)
    expect(saved[0]).toMatchObject({ id: 9, configKey: 'siteConfigEnableAlgoCaptcha', configValue: 'true' })
    expect(s.values.siteConfigEnableAlgoCaptcha).toBe(true)
  })

  it('首次保存的键会重新拉一次列表拿到 id，下次保存带上', async () => {
    const list: any[] = []
    const { api, saved } = fakeApi(list)
    api.update.mockImplementation(async (p: any) => {
      saved.push(p)
      list.push({ id: 42, ...p })
    })
    const s = createSettings(api)
    await s.load()
    await s.save('siteConfigCustomerServiceLink', 'https://a')
    await s.save('siteConfigCustomerServiceLink', 'https://b')
    expect(saved[0].id).toBeUndefined()
    expect(saved[1].id).toBe(42)
  })

  it('手机端和电脑端区服不能同时关闭', async () => {
    const { api } = fakeApi([
      { id: 1, configKey: 'siteConfigEnableMobileRegion', configValue: 'true' },
      { id: 2, configKey: 'siteConfigEnableComputerRegion', configValue: 'false' },
    ])
    const s = createSettings(api)
    await s.load()
    expect(await s.save('siteConfigEnableMobileRegion', false)).toBe(false)
    expect(api.update).not.toHaveBeenCalled()
    expect(s.values.siteConfigEnableMobileRegion).toBe(true)
    expect(s.error.value).toBe('手机端区服和电脑端区服至少需要开启一个')
  })
})
