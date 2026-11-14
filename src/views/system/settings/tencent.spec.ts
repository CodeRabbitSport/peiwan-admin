import { describe, expect, it } from 'vitest'

import { monitorUrl, parseAccounts, validateAccounts } from './tencent'

const good = { id: 'a1', name: '投放一', accessToken: 'tok', accountId: '00123', actionSetId: '456', wechatAppId: 'wx1234567890abcdef', monitorKey: 'k'.repeat(24) }

describe('parseAccounts', () => {
  it('读取已保存的账号列表', () => {
    const r = parseAccounts({ appConfigTencentAttributionAccounts: { configValue: JSON.stringify([good]) } })
    expect(r).toEqual({ ok: true, accounts: [good] })
  })

  it('没有列表时，把旧的单账号配置当成「现有回传账号」', () => {
    const r = parseAccounts({ appConfigTencentAttributionAccountId: { configValue: '99' } })
    expect(r.ok && r.accounts[0]).toMatchObject({ id: 'legacy', name: '现有回传账号', accountId: '99' })
    expect(parseAccounts({})).toEqual({ ok: true, accounts: [] })
  })

  it('列表格式错误时报错，不当成空列表', () => {
    expect(parseAccounts({ appConfigTencentAttributionAccounts: { configValue: '{"x":1}' } }).ok).toBe(false)
    expect(parseAccounts({ appConfigTencentAttributionAccounts: { configValue: 'not json' } }).ok).toBe(false)
  })
})

describe('validateAccounts', () => {
  it('通过时去掉账号 ID 和数据源 ID 的前导 0', () => {
    const r = validateAccounts([{ ...good, name: ' 投放一 ' }])
    expect(r).toMatchObject({ ok: true, accounts: [{ name: '投放一', accountId: '123', actionSetId: '456' }] })
  })

  it('缺密钥或 AppID 格式不对时指出第几个账号', () => {
    expect(validateAccounts([good, { ...good, id: 'b', accessToken: '' }])).toMatchObject({ ok: false, index: 1 })
    expect(validateAccounts([{ ...good, wechatAppId: 'abc' }])).toMatchObject({ ok: false, index: 0 })
  })

  it('账号 ID 或监控密钥重复时不通过', () => {
    expect(validateAccounts([good, { ...good, id: 'b', accountId: '123', monitorKey: 'm'.repeat(24) }]).ok).toBe(false)
    expect(validateAccounts([good, { ...good, id: 'b', accountId: '124' }]).ok).toBe(false)
  })
})

describe('monitorUrl', () => {
  it('账号保存后才生成监控连接', () => {
    const url = monitorUrl({ ...good, accountId: '123' }, 'click', 7, [{ ...good, accountId: '123' }])
    expect(url).toMatch(/^https:\/\/api\.zszs5\.cn\/app-api\/gamer\/tencent-attribution\/monitor\/7\/k{24}\/click\?account_id=__ACCOUNT_ID__/)
    expect(monitorUrl(good, 'click', 7, [])).toBe('')
  })
})
