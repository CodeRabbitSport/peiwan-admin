import { createApp, defineComponent, h, reactive } from 'vue'
import { createRouter, createWebHashHistory, RouterView } from 'vue-router'

import { setupGlobCom } from '@/components'
import { setupElementPlus } from '@/plugins/elementPlus'
import { setupI18n } from '@/plugins/vueI18n'
import { setupStore } from '@/store'

import orderRows from './orders.json'

import '@/plugins/unocss'
import '@/styles/index.scss'

// 此文件只供本地验收，不进入正式入口。所有请求均由 adapter 在内存中响应。
async function mountPreview() {
  const priceExamples: Record<number, Record<string, number>> = {
    111: { productDuration: 90, totalAmount: 15000, actualAmount: 14500, couponAmount: 500, platformFee: 3625, acceptorAmount: 10875 },
    311: { productCount: 3, purchaseCount: 2, totalAmount: 30000, discountAmount: 10000, actualAmount: 19500, couponAmount: 500, platformFee: 4875, acceptorAmount: 14625 },
    114: { totalAmount: 10000, actualAmount: 10000, platformFee: 2500, acceptorAmount: 7500 },
    314: { totalAmount: 10000, actualAmount: 10000, platformFee: 2500, acceptorAmount: 7500 },
  }
  const rows = orderRows.map(row => ({
    ...row,
    ...(row.id === 111 || row.id === 311 ? { userCouponId: 50000 + row.id, couponId: 700 + row.id, couponAmount: 500 } : {}),
    ...priceExamples[row.id],
    ...(row.id === 112 || row.id === 312
      ? {
          // 复现申请金额已写入、审核拒绝但尚未发生退款的正式数据组合。
          ...(row.id === 312
            ? {
                orderNo: 'S202611111535331',
                acceptorStatus: 1,
                acceptorList: orderRows.find(item => item.id === 310)?.acceptorList || [],
              }
            : {}),
          totalAmount: 11800,
          actualAmount: 11800,
          platformFee: 2950,
          acceptorAmount: 8850,
          orderStatus: 1,
          payStatus: 1,
          refundStatus: 0,
          refundAmount: 11800,
          refundTime: null,
          payRefundId: null,
          refundAuditStatus: 2,
          refundApplyReason: '示例：服务计划调整，申请退款。',
          refundAuditReason: '示例：本次退款申请未通过。',
          refundApplyTime: '2026-11-11 15:37:42',
          refundAuditTime: '2026-11-11 15:37:59',
        }
      : {}),
    orderRemark: row.id === 110
      ? '请先联系确认服务时间，按约定内容安排。\n如需更换接单人，请先沟通确认后再开始。'
      : row.id === 310 ? '请在开始前确认游戏区服和目标，备注内容需要完整展示。' : row.orderRemark,
    gameCard: row.id === 110
      ? JSON.stringify({ 角色名: '示例玩家', 游戏ID: '10086201' })
      : row.id === 310 ? { 角色名: '示例玩家', 游戏ID: '10086310' } : '',
    jackpotPrizeList: row.id === 110
      ? JSON.stringify([
          JSON.stringify({ prizeTitle: '游戏礼包（示例）', prizeCover: '/docs/verification/order-management-20261111/product.svg' }),
          { prizeTitle: '积分礼包（示例）' },
        ])
      : row.id === 310 ? [{ prizeTitle: '游戏礼包（示例）', prizeCover: '/docs/verification/order-management-20261111/product.svg' }] : [],
  }))
  const state = reactive({ failDetail: false, error: '', menus: '', requests: [] as string[] })
  const app = createApp(defineComponent({
    setup() {
      return () => h('div', { class: 'preview-shell' }, [
        h('header', { class: 'preview-top' }, [h('strong', '黑牛电竞俱乐部'), h('span', '本地组件验收 · 全部为示例数据'), h('label', [h('input', { type: 'checkbox', checked: state.failDetail, onChange: (e: Event) => state.failDetail = (e.target as HTMLInputElement).checked }), '模拟下一次详情失败'])]),
        h('div', { class: 'preview-body' }, [h('aside', [h('span', '管理后台'), h('p', '订单管理'), h('a', { href: '#/orders' }, '订单列表'), h('p', '服务管理'), h('p', '用户管理'), h('p', '设置中心')]), h('main', [state.error ? h('p', { role: 'alert' }, state.error) : null, h(RouterView), h('details', [h('summary', '菜单归并核对'), h('pre', state.menus)]), h('details', { class: 'request-audit' }, [h('summary', '本地请求记录'), h('pre', state.requests.slice(0, 30).join('\n'))])])]),
      ])
    },
  }))
  await setupI18n(app)
  setupStore(app)
  setupElementPlus(app)
  setupGlobCom(app)
  const { useUserStore } = await import('@/store/modules/user')
  useUserStore().permissions = new Set(['*:*:*'])
  const { setTenantId } = await import('@/utils/auth')
  setTenantId(1)
  const { setupAuth } = await import('@/directives')
  setupAuth(app)
  const { service } = await import('@/config/axios/service')
  const users = Array.from(new Map(rows.flatMap(row => [{ id: row.userId, nickname: row.nickname, mobile: row.mobile, avatar: row.avatar }, ...row.acceptorList.map(a => ({ id: a.acceptorId, nickname: a.nickname, mobile: '13800000000', avatar: a.avatar }))]).map(user => [user.id, user])).values())
  service.defaults.adapter = async (config) => {
    const url = new URL(config.url || '', 'http://local-preview')
    const path = url.pathname
    const params = { ...Object.fromEntries(url.searchParams.entries()), ...(config.params || {}) }
    const data = typeof config.data === 'string' ? JSON.parse(config.data) : config.data || {}
    const type = path.includes('/acc-order/') ? 'companion' : 'fighter'
    state.requests.unshift(`${config.method || 'get'} ${path}${path.endsWith('/update-remark') ? ` ${JSON.stringify(data)}` : ['/order-op-history/list', '/service-order-acceptor/page', '/user-coupon-usage/page'].some(value => path.includes(value)) ? ` ${JSON.stringify(params)}` : ''}`)
    let result: any = { list: [], total: 0 }
    if (path.includes('tenant-order-relation/effective-list')) {
      result = [{ id: 2, name: '示例关联站' }]
    }
    else if (/\/(?:acc-order|service-order)\/page$/.test(path)) {
      const filtered = rows.filter(row => row.type === type
        && (!params.orderNo || row.orderNo.includes(params.orderNo))
        && (params.orderStatus == null || row.orderStatus === Number(params.orderStatus))
        && (params.acceptorStatus == null || row.acceptorStatus === Number(params.acceptorStatus))
        && (params.payStatus == null || row.payStatus === Number(params.payStatus))
        && (params.isRepeated == null || row.isRepeated === params.isRepeated)
        && (!params.userId || String(row.userId).includes(String(params.userId)))
        && (!params.captainId || row.captainId === Number(params.captainId))
        && (params.refundAuditStatus == null || row.refundAuditStatus === Number(params.refundAuditStatus))
        && (!params.tenantScope || params.tenantScope === 'all' || (params.tenantScope === 'related' ? row.relatedOrder : !row.relatedOrder))
        && (!params.orderTenantId || row.orderTenantId === Number(params.orderTenantId)))
      const page = Number(params.pageNo || 1)
      const size = Number(params.pageSize || 10)
      result = { list: filtered.slice((page - 1) * size, page * size), total: filtered.length }
    }
    else if (/\/(?:acc-order|service-order)\/get$/.test(path)) {
      if (state.failDetail) {
        state.failDetail = false
        throw new Error('本地验收模拟：详情加载失败')
      }
      result = rows.find(row => row.type === type && row.id === Number(params.id))
    }
    else if (path.includes('/order-op-history/list')) {
      const row = rows.find(row => row.id === Number(params.orderId))
      result = { list: row?.logs.map((log, i) => ({ id: i + 1, orderId: row.id, orderType: Number(params.orderType), operateTime: log.time, operateContent: `${log.action}：${log.note}`, operatorId: 1, operatorName: log.name, operatorType: log.role === '系统' ? 4 : log.role === '用户' ? 1 : 2 })) || [] }
    }
    else if (path.includes('/service-order-acceptor/page')) {
      const row = rows.find(row => row.type === 'fighter' && row.id === Number(params.orderId))
      const list = row?.acceptorList.map((acceptor, i) => ({ ...acceptor, id: i + 1, orderId: row.id, acceptorStatus: 2, grabTime: row.acceptTime, confirmTime: acceptor.confirmTime, cancelReason: '', remark: '本地示例接单记录' })) || []
      result = { list, total: list.length }
    }
    else if (path.includes('/user-coupon-usage/page')) {
      const row = rows.find(row => row.id === Number(params.bizId) && row.userCouponId === Number(params.userCouponId))
      const list = row?.userCouponId ? [{ id: row.id + 90000, bizId: row.id, userCouponId: row.userCouponId, couponName: '本地示例优惠券', discountAmount: row.couponAmount, usedAt: row.payTime }] : []
      result = { list, total: list.length }
    }
    else if (/\/(?:acc-order-conversation|order-conversation)\/page$/.test(path)) {
      const row = rows.find(row => row.id === Number(params.orderId))
      result = { list: row?.acceptorList.length ? [{ id: row.id + 1000, orderId: row.id }] : [], total: row?.acceptorList.length ? 1 : 0 }
    }
    else if (path.includes('user-info/page')) {
      result = { list: params.id ? users.filter(user => user.id === Number(params.id)) : users.slice(0, 10), total: params.id ? 1 : users.length }
    }
    else if (path.includes('/level-config/page')) {
      result = { list: [{ id: 801, categoryType: 1, categoryId: 8, levelNumber: 1, levelName: '精英陪玩', productImage: '/docs/verification/order-management-20261111/product.svg' }, { id: 802, categoryType: 1, categoryId: 8, levelNumber: 2, levelName: '王牌陪玩', productImage: '/docs/verification/order-management-20261111/product.svg' }, { id: 901, categoryType: 1, categoryId: 9, levelNumber: 1, levelName: '其他分类等级' }], total: 3 }
    }
    else if (path.includes('/product/page')) {
      result = { list: [{ id: 8, productTitle: '打手服务' }], total: 1 }
    }
    else if (config.method !== 'get') {
      const row = rows.find(row => row.type === type && row.id === Number(data.id || data.orderId))
      if (row && path.endsWith('/update')) Object.assign(row, data)
      if (row && path.endsWith('/update-remark')) {
        row.orderRemark = data.orderRemark
        row.logs.unshift({ time: '2026-11-13 10:00:00', role: '管理员', name: '示例管理员', action: '修改订单备注', note: '独立备注接口（本地示例）' })
      }
      if (row && path.endsWith('/audit-order-complete')) {
        row.orderStatus = 2
        row.confirmTime = '2026-11-11 16:00:00'
      }
      if (row && path.endsWith('/audit-refund')) {
        row.refundAuditStatus = data.auditStatus
        row.refundAuditReason = data.auditReason || ''
        row.orderStatus = data.auditStatus === 1 ? 5 : 1
      }
      result = true
    }
    // Even unknown endpoints stop here; no adapter falls back to network requests.
    return { data: { code: 0, msg: 'success', data: structuredClone(result) }, status: 200, statusText: 'OK', headers: {}, config, request: { responseType: config.responseType || '' } }
  }
  const { mergeOrderRoutes } = await import('@/utils/orderRoutes')
  const fixtureMenus = [
    { path: '/order', name: '订单管理', component: '', visible: true, children: [{ path: 'list', name: '打手订单', component: 'gamer/serviceorder/index', visible: true }] },
    { path: '/companion', name: '陪玩订单管理', component: '', visible: true, children: [{ path: 'list', name: '用户陪玩订单', component: 'gamer/accorder/index', visible: true }] },
  ] as AppCustomRouteRecordRaw[]
  const menuSnapshot = JSON.stringify(fixtureMenus)
  function describeMenus(menus: AppCustomRouteRecordRaw[]) {
    const merged = mergeOrderRoutes(menus)
    const entries = merged.flatMap(menu => menu.children || [menu])
    return { visible: entries.filter(menu => menu.visible !== false).map(menu => ({ path: menu.path, component: menu.component })), redirects: entries.filter(menu => menu.redirect).map(menu => menu.redirect) }
  }
  state.menus = JSON.stringify({ both: describeMenus(fixtureMenus), companionOnly: describeMenus([fixtureMenus[1]]), fighterOnly: describeMenus([fixtureMenus[0]]), originalMenusUnchanged: menuSnapshot === JSON.stringify(fixtureMenus) }, null, 2)
  const normalized = mergeOrderRoutes(fixtureMenus)
  const canonical = normalized[0].children![0]
  const metaQuery = Object.fromEntries(new URLSearchParams(canonical.component.split('?')[1]))
  const { default: OrderManagement } = await import('@/views/gamer/orders/index.vue')
  const router = createRouter({ history: createWebHashHistory(), routes: [
    { path: '/orders', name: 'OrderManagement', component: OrderManagement, meta: { query: metaQuery } },
    { path: '/order/list', redirect: '/orders' },
    { path: '/companion/list', redirect: '/orders?type=companion' },
    { path: '/:pathMatch(.*)*', redirect: '/orders' },
  ] })
  app.use(router)
  app.config.errorHandler = (error) => {
    state.error = String(error)
    console.error(error)
  }
  await router.isReady()
  app.mount('#app')
  const style = document.createElement('style')
  style.textContent = 'body{margin:0}.preview-shell{min-height:100vh;background:var(--el-fill-color-light);color:var(--el-text-color-primary)}.preview-top{height:60px;background:var(--el-bg-color);border-bottom:1px solid var(--el-border-color-light);display:flex;align-items:center;gap:32px;padding:0 24px}.preview-top span,.preview-top label{font-size:12px;color:var(--el-text-color-secondary)}.preview-top label{margin-left:auto}.preview-body{display:flex;min-height:calc(100vh - 60px)}.preview-body aside{width:200px;flex-shrink:0;box-sizing:border-box;background:var(--el-bg-color);border-right:1px solid var(--el-border-color-light);padding:28px 20px;font-size:13px}.preview-body aside>span{font-size:11px;color:var(--el-text-color-secondary)}.preview-body aside p{padding:12px 8px}.preview-body aside a{display:block;padding:12px 16px;color:var(--el-color-primary);background:var(--el-color-primary-light-9);border-radius:5px}.preview-body main{padding:24px;min-width:0;flex:1}@media(max-width:900px){.preview-body aside{width:140px}.preview-body main{padding:16px}.preview-top{gap:12px}}'
  document.head.append(style)
}

mountPreview().catch((error) => {
  document.getElementById('app')!.textContent = `本地预览加载失败：${String(error)}`
  console.error(error)
})
