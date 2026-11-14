import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const route = { meta: { query: {} as Record<string, string> }, query: {} as Record<string, string> }
const push = vi.fn()
const hasRoute = vi.fn(() => true)
vi.mock('vue-router', async importOriginal => ({ ...(await importOriginal<any>()), useRoute: () => route, useRouter: () => ({ push, hasRoute }) }))
vi.mock('@/api/gamer/systemconfig', () => ({ SystemConfigApi: { getSystemConfigPage: vi.fn(async () => []), updateSystem: vi.fn() } }))
vi.mock('@/api/gamer/levelapply', () => ({ LevelApply_batchUpdateAllUsersServiceStatus: vi.fn() }))
const setSiteName = vi.fn()
vi.mock('@/store/modules/app', () => ({ useAppStore: () => ({ setSiteName, setSiteLogoUrl: vi.fn() }) }))

const { default: Settings } = await import('./index.vue')
const stubs = { ContentWrap: { template: '<div><slot /></div>' }, Overview: { template: '<div data-test="overview" />', emits: ['go'] }, CategoryPage: { props: ['category', 'tab'], template: '<div data-test="category">{{ category.id }}/{{ tab.id }}</div>', emits: ['go', 'home', 'saved'] } }

beforeEach(() => {
  push.mockClear()
  route.meta.query = {}
  route.query = {}
  hasRoute.mockReturnValue(true)
})

describe('设置中心入口', () => {
  it('菜单参数 cat=overview 显示总览', async () => {
    route.meta.query = { cat: 'overview' }
    const w = mount(Settings, { global: { stubs } })
    await flushPromises()
    expect(w.find('[data-test="overview"]').exists()).toBe(true)
  })

  it('菜单参数 cat=identity，地址里 tab=assessment 时显示对应 Tab', async () => {
    route.meta.query = { cat: 'identity' }
    route.query = { tab: 'assessment' }
    const w = mount(Settings, { global: { stubs } })
    await flushPromises()
    expect(w.find('[data-test="category"]').text()).toBe('identity/assessment')
  })

  it('跳转到某分类时打开该分类的菜单路由，Tab 放在地址参数里', async () => {
    route.meta.query = { cat: 'overview' }
    const w = mount(Settings, { global: { stubs } })
    await flushPromises()
    w.findComponent(stubs.Overview as any).vm.$emit('go', 'growth', 'ads')
    expect(push).toHaveBeenCalledWith({ name: 'SettingsGrowth', query: { tab: 'ads' } })
  })

  it('改了网站名称后同步到顶部站点名', async () => {
    route.meta.query = { cat: 'site' }
    const w = mount(Settings, { global: { stubs } })
    await flushPromises()
    w.findComponent(stubs.CategoryPage as any).vm.$emit('saved', 'siteConfigSiteName', '新名字')
    expect(setSiteName).toHaveBeenCalledWith('新名字')
  })
})
