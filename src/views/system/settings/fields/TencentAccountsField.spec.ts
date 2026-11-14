import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'

import { findField } from '../catalog'
import { createSettings } from '../useSettings'
import TencentAccountsField from './TencentAccountsField.vue'

const DialogStub = { props: ['modelValue', 'title'], template: '<div v-if="modelValue" data-test="dialog"><h3>{{ title }}</h3><slot /><slot name="footer" /></div>' }
const account = { id: 'a1', name: '投放一', accessToken: 'tok', accountId: '123', actionSetId: '456', wechatAppId: 'wx1234567890abcdef', monitorKey: 'k'.repeat(24) }

async function setup(list: any[]) {
  const saved: any[] = []
  const store = createSettings({ list: async () => list, update: vi.fn(async p => saved.push(p)) })
  await store.load()
  const w = mount(TencentAccountsField, {
    props: { field: findField('appConfigTencentAttributionAccounts')!.field, store },
    global: { stubs: { Icon: true, ElDialog: DialogStub } },
  })
  return { w, saved }
}

describe('tencentAccountsField', () => {
  it('显示已保存账号数，「管理账号」可以点开弹窗', async () => {
    const { w } = await setup([{ id: 1, configKey: 'appConfigTencentAttributionAccounts', configValue: JSON.stringify([account]) }])
    expect(w.text()).toContain('已保存 1 个账号')
    await w.find('[data-test="manage"]').trigger('click')
    await flushPromises()
    expect(w.find('[data-test="dialog"] h3').text()).toBe('腾讯广告回传账号')
    expect(w.find('[data-test="add-account"]').exists()).toBe(true)
    w.unmount()
  })

  it('弹窗里保存时校验通过才写入账号列表', async () => {
    const { w, saved } = await setup([{ id: 1, configKey: 'appConfigTencentAttributionAccounts', configValue: JSON.stringify([account]) }])
    await w.find('[data-test="manage"]').trigger('click')
    await flushPromises()
    await w.find('[data-test="save-accounts"]').trigger('click')
    await flushPromises()
    expect(saved[0].configKey).toBe('appConfigTencentAttributionAccounts')
    expect(JSON.parse(saved[0].configValue)).toEqual([account])
    w.unmount()
  })

  it('格式错误时提示，且不能打开编辑', async () => {
    const { w } = await setup([{ id: 1, configKey: 'appConfigTencentAttributionAccounts', configValue: 'bad' }])
    expect(w.text()).toContain('格式有误')
    expect(w.find('[data-test="manage"]').attributes('disabled')).toBeDefined()
    w.unmount()
  })
})
