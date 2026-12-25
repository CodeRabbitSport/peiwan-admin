import { cloneDeep } from 'lodash-es'

import { pathResolve } from './routerHelper'

export type AdminPerspective = 'tenant' | 'hq'

export interface OrganizeOptions {
  perspective: AdminPerspective
}

interface CollectedLeaf {
  route: AppCustomRouteRecordRaw
  fullPath: string
  componentKey: string
  rawComponent: string
}

const HQ_COMPONENT_PATTERNS = [
  /^system\/tenant\/index$/,
  /^system\/tenantPackage\/index$/,
  /^system\/menu\/index$/,
  /^system\/dict\/index$/,
  /^pay\/(?!cashier)/,
  /^infra\//,
]

function normalizeComponentKey(component?: string): string {
  return (component || '').replace(/^\//, '').split('?')[0].trim()
}

function collectLeafRoutes(
  routes: AppCustomRouteRecordRaw[],
  parentPath = '',
): CollectedLeaf[] {
  const result: CollectedLeaf[] = []
  for (const route of routes) {
    const fullPath = route.path.startsWith('/') ? route.path : pathResolve(parentPath, route.path)
    const rawComponent = (route.component || '').replace(/^\//, '').trim()
    const componentKey = normalizeComponentKey(rawComponent)
    if (route.children?.length) {
      result.push(...collectLeafRoutes(route.children, fullPath))
    }
    else if (componentKey || route.redirect) {
      result.push({
        route,
        fullPath,
        componentKey,
        rawComponent,
      })
    }
  }
  return result
}

export function detectHasHqMenus(routes: AppCustomRouteRecordRaw[]): boolean {
  const leaves = collectLeafRoutes(routes)
  return leaves.some(
    leaf =>
      leaf.route.visible !== false
      && HQ_COMPONENT_PATTERNS.some(pattern => pattern.test(leaf.componentKey)),
  )
}

let syntheticIdCounter = 900000

function createDirectoryRoute(params: {
  path: string
  name: string
  componentName: string
  icon: string
  visible?: boolean
  children: AppCustomRouteRecordRaw[]
}): AppCustomRouteRecordRaw {
  return {
    id: ++syntheticIdCounter,
    parentId: 0,
    path: params.path,
    name: params.name,
    componentName: params.componentName,
    icon: params.icon,
    visible: params.visible ?? true,
    keepAlive: true,
    alwaysShow: true,
    children: params.children,
  }
}

function createPageRoute(params: {
  path: string
  name: string
  component: string
  componentName: string
  icon?: string
  visible?: boolean
  keepAlive?: boolean
}): AppCustomRouteRecordRaw {
  return {
    id: ++syntheticIdCounter,
    parentId: 1,
    path: params.path,
    name: params.name,
    component: params.component,
    componentName: params.componentName,
    icon: params.icon ?? '',
    visible: params.visible ?? true,
    keepAlive: params.keepAlive ?? true,
    alwaysShow: false,
  }
}

const PRESERVED_ROUTE_NAMES = new Set([
  'SettingsOverview',
  'SettingsOrder',
  'SettingsIdentity',
  'SettingsMoney',
  'SettingsMessage',
  'SettingsGrowth',
  'SettingsOperation',
  'SettingsContent',
  'SettingsSite',
  'SettingsDecoration',
])

function hideLegacyTree(
  routes: AppCustomRouteRecordRaw[],
  claimedNames: Set<string>,
): AppCustomRouteRecordRaw[] {
  return cloneDeep(routes).map((route) => {
    const nextName
      = route.componentName
        && claimedNames.has(route.componentName)
        && !PRESERVED_ROUTE_NAMES.has(route.componentName)
        ? `Legacy${route.componentName}`
        : route.componentName
    return {
      ...route,
      componentName: nextName,
      visible: false,
      alwaysShow: false,
      children: route.children?.length ? hideLegacyTree(route.children, claimedNames) : undefined,
    }
  })
}

function buildTenantGroups(
  hasComp: (key: string) => boolean,
  visible: boolean,
): AppCustomRouteRecordRaw[] {
  const groups: AppCustomRouteRecordRaw[] = []

  // 1. 工作台
  const workspaceChildren: AppCustomRouteRecordRaw[] = []
  const orderTypes: ('fighter' | 'companion')[] = []
  if (hasComp('gamer/serviceorder/index') || hasComp('gamer/orders/index')) {
    orderTypes.push('fighter')
  }
  if (hasComp('gamer/accorder/index')) {
    orderTypes.push('companion')
  }
  if (orderTypes.length > 0) {
    const initialType = orderTypes.includes('fighter') ? 'fighter' : orderTypes[0]
    workspaceChildren.push(
      createPageRoute({
        path: 'orders',
        name: '统一订单',
        componentName: 'OrderManagement',
        component: `gamer/orders/index?orderTypes=${orderTypes.join(',')}&initialType=${initialType}`,
        visible,
      }),
    )
  }

  const complaintTabs = [
    ['service', 'gamer/serviceordercomplaint/index'],
    ['companion', 'gamer/accordercomplaint/index'],
    ['serviceReview', 'gamer/serviceorderreview/index'],
    ['companionReview', 'gamer/accorderreview/index'],
  ]
    .filter(([, comp]) => hasComp(comp))
    .map(([tab]) => tab)
  if (complaintTabs.length > 0) {
    workspaceChildren.push(
      createPageRoute({
        path: 'complaints',
        name: '售后投诉',
        componentName: 'GamerComplaintsCenter',
        component: `gamer/complaints/index?tabs=${complaintTabs.join(',')}`,
        visible,
      }),
    )
  }

  if (workspaceChildren.length > 0) {
    groups.push(
      createDirectoryRoute({
        path: '/',
        name: '工作台',
        componentName: 'TenantWorkspaceRoot',
        icon: 'ep:monitor',
        visible,
        children: workspaceChildren,
      }),
    )
  }

  // 2. 用户与人员
  const peopleChildren: AppCustomRouteRecordRaw[] = []
  if (hasComp('gamer/userinfo/index')) {
    peopleChildren.push(
      createPageRoute({
        path: 'users',
        name: '老板 / 用户',
        componentName: 'UserInfo',
        component: 'gamer/userinfo/index',
        visible,
      }),
    )
  }
  if (hasComp('gamer/fighter/index') || hasComp('gamer/levelapply/index')) {
    peopleChildren.push(
      createPageRoute({
        path: 'fighters',
        name: '打手管理',
        componentName: 'Fighter',
        component: 'gamer/fighter/index',
        visible,
      }),
    )
  }
  if (hasComp('gamer/companion/index') || hasComp('gamer/companionapply/index')) {
    peopleChildren.push(
      createPageRoute({
        path: 'companions',
        name: '陪玩管理',
        componentName: 'Companion',
        component: 'gamer/companion/index',
        visible,
      }),
    )
  }
  if (hasComp('gamer/userauthverification/index')) {
    peopleChildren.push(
      createPageRoute({
        path: 'realname',
        name: '实名审核',
        componentName: 'UserAuthVerification',
        component: 'gamer/userauthverification/index',
        visible,
      }),
    )
  }
  if (peopleChildren.length > 0) {
    groups.push(
      createDirectoryRoute({
        path: '/tenant-people',
        name: '用户与人员',
        componentName: 'TenantPeopleRoot',
        icon: 'ep:user',
        visible,
        children: peopleChildren,
      }),
    )
  }

  // 3. 财务结算
  const financeChildren: AppCustomRouteRecordRaw[] = []
  const fundTabs = [
    ['income', 'gamer/userincomeexpensedetail/index'],
    ['recharge', 'gamer/depositrecharge/index'],
    ['transfer', 'gamer/deposittransfer/index'],
    ['virtual', 'gamer/virtualpayment/index'],
  ]
    .filter(([, comp]) => hasComp(comp))
    .map(([tab]) => tab)

  const hasAnyFinance
    = fundTabs.length > 0
      || hasComp('gamer/withdraworder/index')
      || hasComp('gamer/userwithdrawaccount/index')
      || hasComp('gamer/giftorder/index')
      || hasComp('gamer/gift/index')
      || hasComp('gamer/finance/overview')

  if (hasAnyFinance) {
    financeChildren.push(
      createPageRoute({
        path: 'overview',
        name: '财务统计',
        componentName: 'GamerFinanceOverview',
        component: 'gamer/finance/overview',
        visible,
      }),
    )
  }
  if (fundTabs.length > 0) {
    financeChildren.push(
      createPageRoute({
        path: 'funds',
        name: '资金与存单',
        componentName: 'GamerFinanceFunds',
        component: `gamer/finance/funds?tabs=${fundTabs.join(',')}`,
        visible,
      }),
    )
  }
  if (hasComp('gamer/withdraworder/index') || hasComp('gamer/userwithdrawaccount/index')) {
    financeChildren.push(
      createPageRoute({
        path: 'withdraw',
        name: '提现审核',
        componentName: 'WithdrawOrder',
        component: 'gamer/withdraworder/index',
        visible,
      }),
    )
  }
  if (hasComp('gamer/giftorder/index') || hasComp('gamer/gift/index')) {
    financeChildren.push(
      createPageRoute({
        path: 'gifts',
        name: '礼物打赏',
        componentName: 'GiftOrder',
        component: 'gamer/giftorder/index',
        visible,
      }),
    )
  }
  if (financeChildren.length > 0) {
    groups.push(
      createDirectoryRoute({
        path: '/tenant-finance',
        name: '财务结算',
        componentName: 'TenantFinanceRoot',
        icon: 'ep:wallet',
        visible,
        children: financeChildren,
      }),
    )
  }

  // 4. 商品与游戏
  const goodsChildren: AppCustomRouteRecordRaw[] = []
  if (hasComp('gamer/productcategory/index') || hasComp('gamer/producttype/index')) {
    goodsChildren.push(
      createPageRoute({
        path: 'games',
        name: '游戏管理',
        componentName: 'ProductCategory',
        component: 'gamer/productcategory/index',
        visible,
      }),
    )
  }
  if (hasComp('gamer/product/index')) {
    goodsChildren.push(
      createPageRoute({
        path: 'products',
        name: '商品管理',
        componentName: 'Product',
        component: 'gamer/product/index',
        visible,
      }),
    )
  }
  const levelTabs = [
    ['fighter', 'gamer/levelconfig/index'],
    ['companion', 'gamer/companionconfig/index'],
  ]
    .filter(([, comp]) => hasComp(comp))
    .map(([tab]) => tab)
  if (levelTabs.length > 0) {
    goodsChildren.push(
      createPageRoute({
        path: 'levels',
        name: '等级与分成',
        componentName: 'GamerLevelCenter',
        component: `gamer/level-center/index?tabs=${levelTabs.join(',')}`,
        visible,
      }),
    )
  }
  if (hasComp('system/page/Setting')) {
    goodsChildren.push(
      createPageRoute({
        path: 'decoration',
        name: '页面装修预览',
        componentName: 'PageSetting',
        component: 'system/page/Setting?section=decoration',
        visible,
      }),
    )
  }
  if (goodsChildren.length > 0) {
    groups.push(
      createDirectoryRoute({
        path: '/tenant-goods',
        name: '商品与游戏',
        componentName: 'TenantGoodsRoot',
        icon: 'ep:goods',
        visible,
        children: goodsChildren,
      }),
    )
  }

  // 5. 运营与内容
  const growthChildren: AppCustomRouteRecordRaw[] = []
  const marketingTabs = [
    ['coupon', 'gamer/coupon/index'],
    ['usercoupon', 'gamer/usercoupon/index'],
    ['usage', 'gamer/usercouponusage/index'],
    ['prizegroup', 'gamer/prizegroup/index'],
  ]
    .filter(([, comp]) => hasComp(comp))
    .map(([tab]) => tab)
  if (marketingTabs.length > 0) {
    growthChildren.push(
      createPageRoute({
        path: 'marketing',
        name: '营销与奖品',
        componentName: 'GamerMarketingCenter',
        component: `gamer/marketing/index?tabs=${marketingTabs.join(',')}`,
        visible,
      }),
    )
  }

  const communityTabs = [
    ['moment', 'gamer/usermoment/index'],
    ['article', 'gamer/article/index'],
    ['articlecategory', 'gamer/articlecategory/index'],
    ['conversation', 'gamer/conversation/index'],
  ]
    .filter(([, comp]) => hasComp(comp))
    .map(([tab]) => tab)
  if (communityTabs.length > 0) {
    growthChildren.push(
      createPageRoute({
        path: 'community',
        name: '社区与内容',
        componentName: 'GamerCommunityCenter',
        component: `gamer/community/index?tabs=${communityTabs.join(',')}`,
        visible,
      }),
    )
  }
  if (growthChildren.length > 0) {
    groups.push(
      createDirectoryRoute({
        path: '/tenant-growth',
        name: '运营与内容',
        componentName: 'TenantGrowthRoot',
        icon: 'ep:present',
        visible,
        children: growthChildren,
      }),
    )
  }

  // 6. 系统与设置
  const systemChildren: AppCustomRouteRecordRaw[] = []
  if (hasComp('system/settings/index') || hasComp('system/systemconfig/index')) {
    systemChildren.push(
      createPageRoute({
        path: 'settings',
        name: '设置中心',
        componentName: 'SettingsCenter',
        component: 'system/settings/index?cat=overview',
        visible,
      }),
    )
  }
  const staffTabs = [
    ['user', 'system/user/index'],
    ['role', 'system/role/index'],
    ['operatelog', 'system/operatelog/index'],
    ['dept', 'system/dept/index'],
    ['post', 'system/post/index'],
  ]
    .filter(([, comp]) => hasComp(comp))
    .map(([tab]) => tab)
  if (staffTabs.length > 0) {
    systemChildren.push(
      createPageRoute({
        path: 'staff',
        name: '员工与日志',
        componentName: 'TenantStaffAudit',
        component: `system/staff-audit/index?tabs=${staffTabs.join(',')}`,
        visible,
      }),
    )
  }
  if (systemChildren.length > 0) {
    groups.push(
      createDirectoryRoute({
        path: '/tenant-system',
        name: '系统与设置',
        componentName: 'TenantSystemRoot',
        icon: 'ep:setting',
        visible,
        children: systemChildren,
      }),
    )
  }

  return groups
}

function buildHqGroups(
  hasComp: (key: string) => boolean,
  visible: boolean,
): AppCustomRouteRecordRaw[] {
  const groups: AppCustomRouteRecordRaw[] = []

  // 1. 租户经营
  const businessChildren: AppCustomRouteRecordRaw[] = []
  if (hasComp('system/tenant/index')) {
    businessChildren.push(
      createPageRoute({
        path: 'dashboard',
        name: '租户数据看板',
        componentName: 'HqTenantDashboard',
        component: 'system/hq/TenantDashboard',
        visible,
      }),
      createPageRoute({
        path: 'tenants',
        name: '租户管理',
        componentName: 'SystemTenant',
        component: 'system/tenant/index',
        visible,
      }),
    )
  }
  const pkgSettlementTabs = [
    ['package', 'system/tenantPackage/index'],
    ['settlement', 'gamer/tenantOrder/SettlementList'],
  ]
    .filter(([, comp]) => hasComp(comp))
    .map(([tab]) => tab)
  if (pkgSettlementTabs.length > 0) {
    businessChildren.push(
      createPageRoute({
        path: 'package-settlement',
        name: '套餐与跨店结算',
        componentName: 'HqPackageSettlement',
        component: `system/hq/PackageSettlement?tabs=${pkgSettlementTabs.join(',')}`,
        visible,
      }),
    )
  }
  if (businessChildren.length > 0) {
    groups.push(
      createDirectoryRoute({
        path: '/hq-business',
        name: '租户经营',
        componentName: 'HqBusinessRoot',
        icon: 'ep:office-building',
        visible,
        children: businessChildren,
      }),
    )
  }

  // 2. 系统与通道
  const hqSystemChildren: AppCustomRouteRecordRaw[] = []
  const platformSettingTabs = [
    ['menu', 'system/menu/index'],
    ['role', 'system/role/index'],
    ['dict', 'system/dict/index'],
    ['notice', 'system/notice/index'],
    ['sensitiveword', 'system/sensitiveword/index'],
    ['area', 'system/area/index'],
    ['notifyTemplate', 'system/notify/template/index'],
    ['notifyMessage', 'system/notify/message/index'],
  ]
    .filter(([, comp]) => hasComp(comp))
    .map(([tab]) => tab)
  if (platformSettingTabs.length > 0) {
    hqSystemChildren.push(
      createPageRoute({
        path: 'platform-settings',
        name: '总站系统设置',
        componentName: 'HqPlatformSettings',
        component: `system/hq/PlatformSettings?tabs=${platformSettingTabs.join(',')}`,
        visible,
      }),
    )
  }

  const channelTabs = [
    ['payApp', 'pay/app/index'],
    ['payOrder', 'pay/order/index'],
    ['payRefund', 'pay/refund/index'],
    ['payTransfer', 'pay/transfer/index'],
    ['payNotify', 'pay/notify/index'],
    ['payWallet', 'pay/wallet/balance/index'],
    ['payTransaction', 'pay/wallet/transaction/WalletTransactionList'],
    ['payRechargePkg', 'pay/wallet/rechargePackage/index'],
    ['smsChannel', 'system/sms/channel/index'],
    ['smsTemplate', 'system/sms/template/index'],
    ['smsLog', 'system/sms/log/index'],
    ['mailAccount', 'system/mail/account/index'],
    ['mailTemplate', 'system/mail/template/index'],
    ['oauth2Client', 'system/oauth2/client/index'],
    ['oauth2Token', 'system/oauth2/token/index'],
    ['socialClient', 'system/social/client/index'],
    ['fileConfig', 'infra/fileConfig/index'],
  ]
    .filter(([, comp]) => hasComp(comp))
    .map(([tab]) => tab)
  if (channelTabs.length > 0) {
    hqSystemChildren.push(
      createPageRoute({
        path: 'channels',
        name: '支付与第三方通道',
        componentName: 'HqPaymentChannels',
        component: `system/hq/PaymentChannels?tabs=${channelTabs.join(',')}`,
        visible,
      }),
    )
  }
  if (hqSystemChildren.length > 0) {
    groups.push(
      createDirectoryRoute({
        path: '/hq-system',
        name: '系统与通道',
        componentName: 'HqSystemRoot',
        icon: 'ep:connection',
        visible,
        children: hqSystemChildren,
      }),
    )
  }

  // 3. 运维与审计
  const infraTabs = [
    ['loginlog', 'system/loginlog/index'],
    ['operatelog', 'system/operatelog/index'],
    ['apiAccessLog', 'infra/apiAccessLog/index'],
    ['apiErrorLog', 'infra/apiErrorLog/index'],
    ['job', 'infra/job/index'],
    ['redis', 'infra/redis/index'],
    ['server', 'infra/server/index'],
    ['druid', 'infra/druid/index'],
    ['config', 'infra/config/index'],
    ['file', 'infra/file/index'],
    ['codegen', 'infra/codegen/index'],
    ['dataSource', 'infra/dataSourceConfig/index'],
    ['swagger', 'infra/swagger/index'],
    ['skywalking', 'infra/skywalking/index'],
    ['webSocket', 'infra/webSocket/index'],
    ['build', 'infra/build/index'],
  ]
    .filter(([, comp]) => hasComp(comp))
    .map(([tab]) => tab)
  if (infraTabs.length > 0) {
    groups.push(
      createDirectoryRoute({
        path: '/hq-infra',
        name: '运维与审计',
        componentName: 'HqInfraRoot',
        icon: 'ep:cpu',
        visible,
        children: [
          createPageRoute({
            path: 'ops',
            name: '运维监控与日志',
            componentName: 'HqInfraOps',
            component: `system/hq/InfraOps?tabs=${infraTabs.join(',')}`,
            visible,
          }),
        ],
      }),
    )
  }

  return groups
}

export function organizeAdminRoutes(
  routes: AppCustomRouteRecordRaw[],
  options: OrganizeOptions = { perspective: 'tenant' },
): AppCustomRouteRecordRaw[] {
  const leaves = collectLeafRoutes(routes)
  const visibleComponents = new Set(
    leaves
      .filter(leaf => leaf.route.visible !== false && Boolean(leaf.componentKey))
      .map(leaf => leaf.componentKey),
  )
  const hasComp = (key: string) => visibleComponents.has(key)

  const hasHq = detectHasHqMenus(routes)
  const activePerspective: AdminPerspective
    = options.perspective === 'hq' && hasHq ? 'hq' : 'tenant'

  const tenantGroups = buildTenantGroups(hasComp, activePerspective === 'tenant')
  const hqGroups = hasHq ? buildHqGroups(hasComp, activePerspective === 'hq') : []

  const organized = activePerspective === 'hq'
    ? [...hqGroups, ...tenantGroups]
    : [...tenantGroups, ...hqGroups]

  const claimedNames = new Set<string>()
  for (const group of organized) {
    if (group.componentName) claimedNames.add(group.componentName)
    for (const child of group.children || []) {
      if (child.componentName) claimedNames.add(child.componentName)
    }
  }

  // 保留后端原始路由树为隐藏路由（visible: false），确保 SettingsOrder 等 router.hasRoute 与历史书签不中断
  const hiddenLegacyRoutes = hideLegacyTree(routes, claimedNames)

  return [...organized, ...hiddenLegacyRoutes]
}
