import { describe, expect, it } from 'vitest'

import {
  detectHasHqMenus,
  organizeAdminRoutes,
} from './adminMenuOrganizer'

function makeRoute(
  partial: Partial<AppCustomRouteRecordRaw> & { path: string, name: string },
): AppCustomRouteRecordRaw {
  return {
    id: Math.floor(Math.random() * 100000),
    parentId: 0,
    componentName: '',
    icon: 'ep:menu',
    visible: true,
    keepAlive: true,
    alwaysShow: false,
    ...partial,
  } as AppCustomRouteRecordRaw
}

const sampleTenantBackendMenus: AppCustomRouteRecordRaw[] = [
  makeRoute({
    path: '/gamer',
    name: '电竞业务',
    alwaysShow: true,
    children: [
      makeRoute({ path: 'service-order', name: '打手订单', component: 'gamer/serviceorder/index' }),
      makeRoute({ path: 'acc-order', name: '陪玩订单', component: 'gamer/accorder/index' }),
      makeRoute({ path: 'order-conv', name: '订单会话', component: 'gamer/orderconversation/index' }),
      makeRoute({ path: 'service-complaint', name: '打手投诉', component: 'gamer/serviceordercomplaint/index' }),
      makeRoute({ path: 'acc-complaint', name: '陪玩投诉', component: 'gamer/accordercomplaint/index' }),
      makeRoute({ path: 'userinfo', name: '用户信息', component: 'gamer/userinfo/index' }),
      makeRoute({ path: 'experience', name: '经验记录', component: 'gamer/experiencerecord/index' }),
      makeRoute({ path: 'fighter', name: '打手列表', component: 'gamer/fighter/index' }),
      makeRoute({ path: 'level-apply', name: '等级申请', component: 'gamer/levelapply/index' }),
      makeRoute({ path: 'ranking', name: '接单排行', component: 'gamer/levelapply/Ranking' }),
      makeRoute({ path: 'companion', name: '陪玩列表', component: 'gamer/companion/index' }),
      makeRoute({ path: 'companion-apply', name: '陪玩申请', component: 'gamer/companionapply/index' }),
      makeRoute({ path: 'realname', name: '实名认证', component: 'gamer/userauthverification/index' }),
      makeRoute({ path: 'income-detail', name: '收支明细', component: 'gamer/userincomeexpensedetail/index' }),
      makeRoute({ path: 'deposit-recharge', name: '保证金充值', component: 'gamer/depositrecharge/index' }),
      makeRoute({ path: 'withdraw-order', name: '提现订单', component: 'gamer/withdraworder/index' }),
      makeRoute({ path: 'withdraw-account', name: '收款账户', component: 'gamer/userwithdrawaccount/index' }),
      makeRoute({ path: 'gift-order', name: '礼物订单', component: 'gamer/giftorder/index' }),
      makeRoute({ path: 'gift', name: '礼物配置', component: 'gamer/gift/index' }),
      makeRoute({ path: 'product-category', name: '产品分类', component: 'gamer/productcategory/index' }),
      makeRoute({ path: 'product-type', name: '产品类型', component: 'gamer/producttype/index' }),
      makeRoute({ path: 'product', name: '商品列表', component: 'gamer/product/index' }),
      makeRoute({ path: 'level-config', name: '打手等级', component: 'gamer/levelconfig/index' }),
      makeRoute({ path: 'companion-config', name: '陪玩等级', component: 'gamer/companionconfig/index' }),
      makeRoute({ path: 'coupon', name: '优惠券', component: 'gamer/coupon/index' }),
      makeRoute({ path: 'user-coupon', name: '用户优惠券', component: 'gamer/usercoupon/index' }),
      makeRoute({ path: 'prize-group', name: '奖品组', component: 'gamer/prizegroup/index' }),
      makeRoute({ path: 'user-moment', name: '用户动态', component: 'gamer/usermoment/index' }),
      makeRoute({ path: 'moment-like', name: '动态点赞', component: 'gamer/usermomentlike/index' }),
      makeRoute({ path: 'article', name: '文章管理', component: 'gamer/article/index' }),
    ],
  }),
  makeRoute({
    path: '/system',
    name: '系统管理',
    alwaysShow: true,
    children: [
      makeRoute({
        path: 'settings-overview',
        name: '设置总览',
        componentName: 'SettingsOverview',
        component: 'system/settings/index?cat=overview',
      }),
      makeRoute({
        path: 'settings-order',
        name: '订单设置',
        componentName: 'SettingsOrder',
        component: 'system/settings/index?cat=order',
      }),
      makeRoute({
        path: 'page-setting',
        name: '页面设置',
        componentName: 'PageSetting',
        component: 'system/page/Setting',
      }),
      makeRoute({ path: 'user', name: '用户管理', component: 'system/user/index' }),
      makeRoute({ path: 'role', name: '角色管理', component: 'system/role/index' }),
      makeRoute({ path: 'operate-log', name: '操作日志', component: 'system/operatelog/index' }),
    ],
  }),
]

const sampleHqExtraMenus: AppCustomRouteRecordRaw[] = [
  makeRoute({
    path: '/tenant-center',
    name: '租户中心',
    alwaysShow: true,
    children: [
      makeRoute({ path: 'tenant', name: '租户列表', component: 'system/tenant/index' }),
      makeRoute({ path: 'tenant-package', name: '租户套餐', component: 'system/tenantPackage/index' }),
      makeRoute({ path: 'settlement', name: '跨店结算', component: 'gamer/tenantOrder/SettlementList' }),
      makeRoute({ path: 'menu', name: '菜单管理', component: 'system/menu/index' }),
      makeRoute({ path: 'dict', name: '字典管理', component: 'system/dict/index' }),
    ],
  }),
  makeRoute({
    path: '/pay',
    name: '支付管理',
    alwaysShow: true,
    children: [
      makeRoute({ path: 'app', name: '支付应用', component: 'pay/app/index' }),
      makeRoute({ path: 'order', name: '支付订单', component: 'pay/order/index' }),
    ],
  }),
  makeRoute({
    path: '/infra',
    name: '基础设施',
    alwaysShow: true,
    children: [
      makeRoute({ path: 'redis', name: 'Redis监控', component: 'infra/redis/index' }),
      makeRoute({ path: 'job', name: '定时任务', component: 'infra/job/index' }),
    ],
  }),
]

describe('adminMenuOrganizer 双视角菜单收编与权限契约', () => {
  it('普通租户账号不识别为总站账号，生成 6 大经营域且商品管理为独立二级菜单', () => {
    expect(detectHasHqMenus(sampleTenantBackendMenus)).toBe(false)

    const result = organizeAdminRoutes(sampleTenantBackendMenus, { perspective: 'tenant' })
    const visibleGroups = result.filter(item => item.visible !== false)

    expect(visibleGroups.map(item => item.name)).toEqual([
      '工作台',
      '用户与人员',
      '财务结算',
      '商品与游戏',
      '运营与内容',
      '系统与设置',
    ])

    const goodsChildren = visibleGroups
      .find(item => item.name === '商品与游戏')!
      .children!
      .filter(item => item.visible !== false)
    expect(goodsChildren.map(item => item.name)).toEqual([
      '游戏管理',
      '商品管理',
      '等级与分成',
      '页面装修预览',
    ])
    expect(goodsChildren.find(item => item.name === '商品管理')?.component).toBe('gamer/product/index')
  })

  it('只暴露后端已授权的二级菜单与聚合 Tab，不越权注入未授权模块', () => {
    const cashierMenus: AppCustomRouteRecordRaw[] = [
      makeRoute({
        path: '/gamer',
        name: '订单业务',
        children: [
          makeRoute({ path: 'service-order', name: '打手订单', component: 'gamer/serviceorder/index' }),
          makeRoute({ path: 'userinfo', name: '用户信息', component: 'gamer/userinfo/index' }),
          makeRoute({ path: 'coupon', name: '优惠券', component: 'gamer/coupon/index' }),
        ],
      }),
    ]

    const result = organizeAdminRoutes(cashierMenus, { perspective: 'tenant' })
    const visibleGroups = result.filter(item => item.visible !== false)

    expect(visibleGroups.map(item => item.name)).toEqual([
      '工作台',
      '用户与人员',
      '运营与内容',
    ])

    const workspaceItems = visibleGroups[0].children!.filter(item => item.visible !== false)
    expect(workspaceItems.map(item => item.name)).toEqual(['统一订单'])
    expect(workspaceItems[0].component).toContain('orderTypes=fighter')
    expect(workspaceItems[0].component).not.toContain('companion')

    const growthItems = visibleGroups[2].children!.filter(item => item.visible !== false)
    expect(growthItems.map(item => item.name)).toEqual(['营销与奖品'])
    expect(growthItems[0].component).toBe('gamer/marketing/index?tabs=coupon')
  })

  it('保留原有设置中心子分类与被收编子表的隐藏路由，确保 router.hasRoute 与旧链接可用', () => {
    const result = organizeAdminRoutes(sampleTenantBackendMenus, { perspective: 'tenant' })
    const flatAll = result.flatMap(group => [group, ...(group.children || [])])

    const settingsOrder = flatAll.find(item => item.componentName === 'SettingsOrder')
    expect(settingsOrder).toBeDefined()
    expect(settingsOrder?.visible).toBe(false)

    const legacyRanking = flatAll.find(item => item.component === 'gamer/levelapply/Ranking')
    expect(legacyRanking).toBeDefined()
    expect(legacyRanking?.visible).toBe(false)
  })

  it('超管账号识别出总站菜单后，切换到总站视角展示 3 大总控域 6 个页面，隔离日常租户菜单', () => {
    const superAdminMenus = [...sampleTenantBackendMenus, ...sampleHqExtraMenus]
    expect(detectHasHqMenus(superAdminMenus)).toBe(true)

    const hqResult = organizeAdminRoutes(superAdminMenus, { perspective: 'hq' })
    const visibleGroups = hqResult.filter(item => item.visible !== false)

    expect(visibleGroups.map(item => item.name)).toEqual([
      '租户经营',
      '系统与通道',
      '运维与审计',
    ])

    expect(
      visibleGroups.map(group => group.children?.filter(c => c.visible !== false).map(c => c.name)),
    ).toEqual([
      ['租户数据看板', '租户管理', '套餐与跨店结算'],
      ['总站系统设置', '支付与第三方通道'],
      ['运维监控与日志'],
    ])
  })
})
