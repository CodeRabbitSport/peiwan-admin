import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'

import { resolveView } from '../catalog'
import { createSettings } from '../useSettings'
import CategoryPage from './CategoryPage.vue'
import Overview from './Overview.vue'

vi.mock('@/api/gamer/levelapply', () => ({ LevelApply_batchUpdateAllUsersServiceStatus: vi.fn() }))
const stubs = { Icon: true, UploadImg: true, UploadImgs: true, Editor: true, AliyunRealNameField: true, MiniProgramField: true, AssessmentCodeField: true, H5LinkField: true, DecorationPreviewField: true, ThemeField: true }

async function store(list: any[] = []) {
  const saved: any[] = []
  const s = createSettings({ list: async () => list, update: vi.fn(async p => saved.push(p)) })
  await s.load()
  return { s, saved }
}

describe('resolveView', () => {
  it('菜单参数 cat=overview 或没有参数时显示总览', () => {
    expect(resolveView({ cat: 'overview' })).toEqual({ view: 'overview' })
    expect(resolveView({})).toEqual({ view: 'overview' })
  })
  it('分类页默认第 1 个 Tab，Tab 不存在时也回到第 1 个', () => {
    expect(resolveView({ cat: 'identity' })).toMatchObject({ view: 'category', category: { id: 'identity' }, tab: { id: 'realname' } })
    expect(resolveView({ cat: 'identity', tab: 'assessment' })).toMatchObject({ tab: { id: 'assessment' } })
    expect(resolveView({ cat: 'identity', tab: 'nope' })).toMatchObject({ tab: { id: 'realname' } })
  })
})

describe('overview', () => {
  it('8 张业务卡片 + 页面装修低频条；点标签进对应 Tab', async () => {
    const { s } = await store()
    const w = mount(Overview, { props: { store: s }, global: { stubs } })
    expect(w.findAll('[data-test="card"]').length).toBe(8)
    expect(w.find('[data-test="low"]').text()).toContain('页面装修')
    await w.find('[data-test="card"][data-cat="identity"] [data-tab="assessment"]').trigger('click')
    expect(w.emitted('go')![0]).toEqual(['identity', 'assessment'])
  })
  it('卡片上的开关直接保存，不跳转', async () => {
    const { s, saved } = await store()
    const w = mount(Overview, { props: { store: s }, global: { stubs } })
    await w.find('[data-test="card"][data-cat="order"] .el-switch').trigger('click')
    await flushPromises()
    expect(saved[0].configKey).toBe('siteHistoryAcceptors')
    expect(w.emitted('go')).toBeUndefined()
  })
})

describe('categoryPage', () => {
  it('显示当前 Tab 的设置项和本页位置，点其他 Tab 发出切换', async () => {
    const { s } = await store()
    const view = resolveView({ cat: 'identity', tab: 'assessment' }) as any
    const w = mount(CategoryPage, { props: { store: s, category: view.category, tab: view.tab }, global: { stubs } })
    expect(w.text()).toContain('启用考核码')
    expect(w.find('[data-test="location"]').text()).toContain('设置中心 › 实名与考核 › 申请考核')
    expect(w.find('[data-test="location"]').text()).toContain('页面设置')
    await w.find('[data-test="tab"][data-tab="realname"]').trigger('click')
    expect(w.emitted('go')![0]).toEqual(['identity', 'realname'])
  })
})
