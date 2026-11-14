import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'

import { findField } from '../catalog'
import { createSettings } from '../useSettings'
import AutoPickOrderField from './AutoPickOrderField.vue'
import NavTextField from './NavTextField.vue'
import OrderTimeoutField from './OrderTimeoutField.vue'

const batchUpdate = vi.fn(async () => {})
vi.mock('@/api/gamer/levelapply', () => ({ LevelApply_batchUpdateAllUsersServiceStatus: () => batchUpdate() }))

async function setup(component: any, key: string, list: any[] = []) {
  const saved: any[] = []
  const store = createSettings({ list: async () => list, update: vi.fn(async p => saved.push(p)) })
  await store.load()
  const w = mount(component, { props: { field: findField(key)!.field, store }, global: { stubs: { Icon: true } } })
  return { w, saved }
}

describe('订单超时时间', () => {
  it('120 分钟显示为 2 小时，改成 3 天后保存为 4320 分钟', async () => {
    const { w, saved } = await setup(OrderTimeoutField, 'siteConfigOrderTimeoutTime', [{ id: 1, configKey: 'siteConfigOrderTimeoutTime', configValue: '120' }])
    expect((w.find('input').element as HTMLInputElement).value).toBe('2')
    await w.find('input').setValue('3')
    ;(w.vm as any).unit = 'day'
    await flushPromises()
    await w.find('[data-test="save"]').trigger('click')
    await flushPromises()
    expect(saved[0]).toMatchObject({ configKey: 'siteConfigOrderTimeoutTime', configValue: '4320' })
  })
})

describe('首页导航文案', () => {
  it('三个文案一起保存，空的用默认文字', async () => {
    const { w, saved } = await setup(NavTextField, 'copywritingConfigEscortText')
    const inputs = w.findAll('input')
    await inputs[0].setValue(' 代练 ')
    await inputs[2].setValue('')
    await w.find('[data-test="save"]').trigger('click')
    await flushPromises()
    expect(saved.map(p => [p.configKey, p.configValue])).toEqual([
      ['copywritingConfigEscortText', '代练'],
      ['copywritingConfigCompanionText', '陪玩'],
      ['copywritingConfigRankText', '排行榜'],
    ])
  })
})

describe('自动接单模式', () => {
  it('切换后保存，并批量更新所有用户服务状态', async () => {
    const { w, saved } = await setup(AutoPickOrderField, 'appConfigEnableAutoPickOrder')
    await w.find('.el-switch').trigger('click')
    await flushPromises()
    expect(saved[0]).toMatchObject({ configKey: 'appConfigEnableAutoPickOrder', configValue: 'true' })
    expect(batchUpdate).toHaveBeenCalledTimes(1)
  })
})
