import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'

import { findField } from '../catalog'
import { createSettings } from '../useSettings'
import SettingField from './SettingField.vue'

async function setup(list: any[], key: string) {
  const saved: any[] = []
  const store = createSettings({ list: async () => list, update: vi.fn(async p => saved.push(p)) })
  await store.load()
  const w = mount(SettingField, {
    props: { field: findField(key)!.field, store },
    global: { stubs: { UploadImg: true, UploadImgs: true, Editor: true, Icon: true } },
  })
  return { w, store, saved }
}

describe('settingField', () => {
  it('开关点一下立即保存', async () => {
    const { w, saved } = await setup([], 'siteConfigEnableAlgoCaptcha')
    await w.find('.el-switch').trigger('click')
    await flushPromises()
    expect(saved[0]).toMatchObject({ configKey: 'siteConfigEnableAlgoCaptcha', configValue: 'true' })
  })

  it('文本改了之后出现保存按钮，点了才保存', async () => {
    const { w, saved } = await setup([], 'siteConfigCustomerServiceLink')
    expect(w.find('[data-test="save"]').exists()).toBe(false)
    await w.find('input').setValue('https://kf')
    expect(saved.length).toBe(0)
    await w.find('[data-test="save"]').trigger('click')
    await flushPromises()
    expect(saved[0]).toMatchObject({ configKey: 'siteConfigCustomerServiceLink', configValue: 'https://kf' })
    expect(w.find('[data-test="save"]').exists()).toBe(false)
  })

  it('撤销恢复成已保存的值', async () => {
    const { w } = await setup([{ id: 1, configKey: 'siteConfigCustomerServiceLink', configValue: 'old' }], 'siteConfigCustomerServiceLink')
    await w.find('input').setValue('new')
    await w.find('[data-test="reset"]').trigger('click')
    expect((w.find('input').element as HTMLInputElement).value).toBe('old')
  })

  it('富文本显示是否已填写，并能打开编辑', async () => {
    const { w } = await setup([{ id: 1, configKey: 'siteConfigPrivacyContent', configValue: '<p>隐私</p>' }], 'siteConfigPrivacyContent')
    expect(w.text()).toContain('已填写')
    expect(w.find('[data-test="edit-rich"]').exists()).toBe(true)
  })
})
