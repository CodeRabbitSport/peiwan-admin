import { describe, expect, it } from 'vitest'

import { fromMinutes, h5Url, normalizeCarousel, normalizeTheme, summaryOf, THEME_DEFAULTS, THEME_FIELDS, themeSaveEntries, toMinutes } from './format'

describe('订单超时时间', () => {
  it('分钟数按能整除的最大单位显示', () => {
    expect(fromMinutes(15)).toEqual({ value: 15, unit: 'minute' })
    expect(fromMinutes(120)).toEqual({ value: 2, unit: 'hour' })
    expect(fromMinutes(2880)).toEqual({ value: 2, unit: 'day' })
    expect(fromMinutes(0)).toEqual({ value: 0, unit: 'minute' })
  })
  it('保存时换算回分钟', () => {
    expect(toMinutes(2, 'hour')).toBe(120)
    expect(toMinutes(1, 'day')).toBe(1440)
  })
})

describe('首页轮播图', () => {
  it('接受 JSON 字符串或数组，去掉空项', () => {
    expect(normalizeCarousel('["a", " ", "b"]')).toEqual(['a', 'b'])
    expect(normalizeCarousel(['x'])).toEqual(['x'])
    expect(normalizeCarousel('bad')).toEqual([])
    expect(normalizeCarousel('')).toEqual([])
  })
})

describe('主题色系', () => {
  it('缺的颜色用默认值补齐，主色用单独保存的主题色', () => {
    const t = normalizeTheme('{"textColor":"#111111"}', '#123ABC')
    expect(t.textColor).toBe('#111111')
    expect(t.primaryColor).toBe('#123ABC')
    expect(t.surfaceColor).toBe(THEME_DEFAULTS.surfaceColor)
  })
  it('兼容旧的嵌套写法和别名', () => {
    expect(normalizeTheme('{"theme":{"secondaryTextColor":"#222222"}}').textSecondaryColor).toBe('#222222')
  })
})

describe('主题色系保存', () => {
  it('主题色、新键 decorationConfigThemeTokens、旧别名 decorationConfigTheme 一起写，主色保持一致', () => {
    const entries = themeSaveEntries({ ...THEME_DEFAULTS, primaryColor: '#000000' }, '#abcdef')
    expect(entries.map(e => e[0])).toEqual(['decorationConfigThemeColor', 'decorationConfigThemeTokens', 'decorationConfigTheme'])
    expect(entries[0][1]).toBe('#ABCDEF')
    expect((entries[1][1] as any).primaryColor).toBe('#ABCDEF')
    expect(entries[2][1]).toEqual(entries[1][1])
  })
  it('可编辑的颜色 37 项、图片 3 项', () => {
    expect(THEME_FIELDS.filter(f => !f.image).length).toBe(37)
    expect(THEME_FIELDS.filter(f => f.image).map(f => f.key)).toEqual(['pageBackgroundImage', 'headerBackgroundImage', 'loginBackgroundImage'])
  })
})

describe('微信防红链接', () => {
  it('用租户域名拼出 /html/ 地址，没有 key 时为空', () => {
    expect(h5Url('ab12CD', 'h5.zszs5.cn')).toBe('https://h5.zszs5.cn/html/ab12CD')
    expect(h5Url('ab12CD', 'https://x.cn/')).toBe('https://x.cn/html/ab12CD')
    expect(h5Url('', 'x.cn')).toBe('')
  })
})

describe('总览卡片上的摘要', () => {
  it('按字段类型给出简短的当前值', () => {
    expect(summaryOf({ type: 'number', unit: '%' } as any, 0.6)).toBe('0.6 %')
    expect(summaryOf({ type: 'richtext' } as any, '<p>x</p>')).toBe('已填写')
    expect(summaryOf({ type: 'richtext' } as any, '')).toBe('未填写')
    expect(summaryOf({ type: 'select', options: [{ label: '一天只弹一次', value: 'daily' }] } as any, 'daily')).toBe('一天只弹一次')
    expect(summaryOf({ type: 'text' } as any, '')).toBe('未填写')
  })
})
