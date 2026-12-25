import { mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { defineComponent, h, inject, provide } from 'vue'

const pinia = createPinia()
setActivePinia(pinia)

const { default: OrderListTable } = await import('./OrderListTable.vue')

const tableRowsSymbol = Symbol('table-rows')

const ElTableStub = defineComponent({
  name: 'ElTable',
  props: { data: { type: Array, default: () => [] } },
  setup(props, { slots }) {
    provide(tableRowsSymbol, () => props.data)
    return () => h('div', { class: 'orders-table-stub' }, slots.default?.())
  },
})

const ElTableColumnStub = defineComponent({
  name: 'ElTableColumn',
  props: { label: String },
  setup(props, { slots }) {
    const getRows = inject<() => any[]>(tableRowsSymbol, () => [])
    return () =>
      h(
        'div',
        { 'class': 'col-stub', 'data-col': props.label || '' },
        getRows().map((row, $index) => slots.default?.({ row, $index })),
      )
  },
})

const sampleRow = {
  id: 10842,
  orderNo: 'GM2026122500842',
  payOrderId: 'PAY88901',
  totalAmount: 12000,
  actualAmount: 10800,
  acceptorAmount: 8600,
  compensationAmount: 0,
  payChannelCode: 'wx_lite',
  orderStatus: 1,
  payStatus: 1,
  acceptorStatus: 1,
  isRepeated: true,
  productName: '三角洲行动护航撤离单',
  categoryName: '三角洲行动',
  gameRegion: '微信区',
  productCount: 1,
  userId: 501,
  nickname: '王老板',
  orderRemark: '带猛攻',
  createTime: '2026-12-25 20:00:00',
  payTime: '2026-12-25 20:01:00',
  acceptorList: [
    {
      id: 1,
      orderId: 10842,
      acceptorId: 777,
      nickname: '金牌打手阿泽',
      confirmTime: '2026-12-25 20:02:00',
    },
  ],
}

const stubs = {
  ContentWrap: { template: '<div class="content-wrap-stub"><slot /></div>' },
  Icon: { props: ['icon'], template: '<i :data-icon="icon" />' },
  ElTable: ElTableStub,
  ElTableColumn: ElTableColumnStub,
  OrderActions: {
    props: ['type', 'row'],
    emits: ['action'],
    template: '<button data-test="order-actions" type="button">更多操作</button>',
  },
}

describe('orderListTable 宽松表格与工单卡片双视图', () => {
  it('默认渲染宽松表格视图的 2x2 金额网格与五维状态标签，点击单号触发原版详情弹窗事件', async () => {
    const wrapper = mount(OrderListTable, {
      props: {
        type: 'fighter',
        rows: [sampleRow as any],
        loading: false,
        total: 1,
      },
      global: {
        plugins: [pinia, ElementPlus],
        stubs,
      },
    })

    expect(wrapper.find('.orders-table').exists()).toBe(true)
    expect(wrapper.find('.amount-grid').text()).toContain('订单金额')
    expect(wrapper.find('.amount-grid').text()).toContain('实付金额')
    expect(wrapper.find('.amount-grid').text()).toContain('到手金额')
    expect(wrapper.find('.amount-grid').text()).toContain('炸单补偿')
    expect(wrapper.findAll('.status-item')).toHaveLength(5)

    await wrapper.find('.order-number').trigger('click')
    expect(wrapper.emitted('detail')?.[0]).toEqual([sampleRow])
  })

  it('切换到工单卡片视图后渲染派单卡片，点击卡片订单详情同样触发原版详情弹窗事件', async () => {
    const wrapper = mount(OrderListTable, {
      props: {
        type: 'fighter',
        rows: [sampleRow as any],
        loading: false,
        total: 1,
      },
      global: {
        plugins: [pinia, ElementPlus],
        stubs,
      },
    })

    const radios = wrapper.findAll('input[type="radio"]')
    const cardRadio = radios.find(r => (r.element as HTMLInputElement).value === 'card')
    expect(cardRadio).toBeDefined()
    await cardRadio!.setValue(true)

    expect(wrapper.find('.orders-table').exists()).toBe(false)
    expect(wrapper.find('.order-dispatch-card').exists()).toBe(true)
    expect(wrapper.find('.order-dispatch-card').text()).toContain('三角洲行动护航撤离单')
    expect(wrapper.find('.order-dispatch-card').text()).toContain('金牌打手阿泽')

    const detailBtn = wrapper
      .findAll('.order-dispatch-card button')
      .find(btn => btn.text().includes('订单详情'))
    expect(detailBtn).toBeDefined()
    await detailBtn!.trigger('click')
    expect(wrapper.emitted('detail')?.[0]).toEqual([sampleRow])
  })
})
