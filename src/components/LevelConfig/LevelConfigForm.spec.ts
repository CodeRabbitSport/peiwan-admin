import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { LevelConfigApi } from '@/api/gamer/levelconfig'
import { ProductCategoryApi } from '@/api/gamer/productcategory'

import LevelConfigForm from './LevelConfigForm.vue'

vi.mock('@/api/gamer/levelconfig', () => ({
  LevelConfigApi: {
    getLevelConfig: vi.fn(),
    createLevelConfig: vi.fn(),
    updateLevelConfig: vi.fn(),
  },
}))

vi.mock('@/api/gamer/productcategory', () => ({
  ProductCategoryApi: {
    getProductCategoryPage: vi.fn(),
  },
}))

vi.mock('@/api/gamer/product', () => ({
  ProductApi: {
    getProductPage: vi.fn(),
  },
}))

const mockMessage = {
  success: vi.fn(),
  error: vi.fn(),
}

vi.stubGlobal('useI18n', () => ({ t: (key: string) => key }))
vi.stubGlobal('useMessage', () => mockMessage)

function baseLevelConfig(overrides: Record<string, any> = {}) {
  return {
    id: 12,
    categoryType: 2,
    categoryId: 100,
    gameRegion: '',
    levelName: '金牌打手',
    levelNumber: 2,
    levelIcon: '',
    upgradeFee: 0,
    upgradeDays: 0,
    isDefault: false,
    canUpgrade: true,
    depositFee: 5000,
    dailyOrderLimit: 10,
    newOrderDelaySeconds: 0,
    withdrawalFeeRate: 5,
    dailyWithdrawalLimit: 1,
    orderFeeUnfreezeSeconds: 3600,
    rewardCommissionRate: 10,
    canCancelOrder: true,
    canRefundOrder: true,
    canViewRefundPhone: true,
    canViewUnrefundedPhone: false,
    viewPhoneDaysLimit: -1,
    canSetAnnouncement: true,
    depositRefundSafeDays: 7,
    restrictedProductIds: '11,22',
    dailyOrderFeeLimit: 0,
    simultaneousOrderLimit: 3,
    orderVerificationType: 0,
    upgradeSlotLimit: 0,
    allowDepositRecharge: true,
    remark: 'test',
    ...overrides,
  }
}

function mountForm(onError?: (err: unknown) => void) {
  return mount(LevelConfigForm, {
    props: { categoryType: 2, categoryLabel: '打手' },
    global: {
      config: {
        errorHandler: err => onError?.(err),
      },
      stubs: {
        Dialog: {
          template: '<div v-if="modelValue"><slot /><slot name="footer" /></div>',
          props: ['modelValue', 'title'],
        },
        UploadImg: true,
        Pagination: true,
        Icon: true,
      },
    },
  })
}

function findSwitchByLabel(wrapper: ReturnType<typeof mountForm>, label: string) {
  const item = wrapper.findAll('.el-form-item').find(el => el.find('.el-form-item__label').text().trim() === label)
  expect(item, `未找到表单项：${label}`).toBeTruthy()
  return item!.find('.el-switch')
}

describe('levelConfigForm', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(ProductCategoryApi.getProductCategoryPage).mockResolvedValue({
      list: [{ id: 100, categoryName: '王者荣耀', orderReceivingRegion: '' }],
      total: 1,
    } as any)
  })

  it('编辑回显布尔开关 canCancelOrder / canRefundOrder 并能关闭提交布尔值', async () => {
    vi.mocked(LevelConfigApi.getLevelConfig).mockResolvedValue(baseLevelConfig() as any)
    vi.mocked(LevelConfigApi.updateLevelConfig).mockResolvedValue(true as any)

    const wrapper = mountForm()
    await (wrapper.vm as any).open('update', 12)
    await flushPromises()

    const cancelSwitch = findSwitchByLabel(wrapper, '可自主取消接单订单')
    const refundSwitch = findSwitchByLabel(wrapper, '可自主退款接单订单')
    expect(cancelSwitch.classes()).toContain('is-checked')
    expect(refundSwitch.classes()).toContain('is-checked')

    // 点击一次即可从 true 切到 false，同时 dailyOrderFeeLimit=0 不会触发必填校验失败
    await cancelSwitch.trigger('click')
    await refundSwitch.trigger('click')
    await flushPromises()
    expect(cancelSwitch.classes()).not.toContain('is-checked')
    expect(refundSwitch.classes()).not.toContain('is-checked')

    const confirmBtn = wrapper.findAll('button').find(b => b.text().trim() === '确 定')
    await confirmBtn!.trigger('click')
    await flushPromises()

    expect(LevelConfigApi.updateLevelConfig).toHaveBeenCalledTimes(1)
    const payload = vi.mocked(LevelConfigApi.updateLevelConfig).mock.calls[0][0]
    expect(payload.canCancelOrder).toBe(false)
    expect(payload.canRefundOrder).toBe(false)
    expect(payload.depositFee).toBe(5000)
    expect(payload.dailyOrderFeeLimit).toBe(0)
  })

  it('提交失败重试不会重复将金额乘以 100', async () => {
    vi.mocked(LevelConfigApi.getLevelConfig).mockResolvedValue(
      baseLevelConfig({ depositFee: 1234, dailyOrderFeeLimit: 5600, canCancelOrder: false }) as any,
    )
    vi.mocked(LevelConfigApi.updateLevelConfig)
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce(true as any)

    const errors: unknown[] = []
    const wrapper = mountForm(err => errors.push(err))
    await (wrapper.vm as any).open('update', 12)
    await flushPromises()

    const cancelSwitch = findSwitchByLabel(wrapper, '可自主取消接单订单')
    expect(cancelSwitch.classes()).not.toContain('is-checked')
    await cancelSwitch.trigger('click')
    await flushPromises()

    const confirmBtn = wrapper.findAll('button').find(b => b.text().trim() === '确 定')
    await confirmBtn!.trigger('click')
    await flushPromises()
    expect(errors).toHaveLength(1)
    await confirmBtn!.trigger('click')
    await flushPromises()

    expect(LevelConfigApi.updateLevelConfig).toHaveBeenCalledTimes(2)
    const secondPayload = vi.mocked(LevelConfigApi.updateLevelConfig).mock.calls[1][0]
    expect(secondPayload.canCancelOrder).toBe(true)
    expect(secondPayload.depositFee).toBe(1234)
    expect(secondPayload.dailyOrderFeeLimit).toBe(5600)
  })
})
