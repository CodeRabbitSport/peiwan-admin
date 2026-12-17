import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'

import PaginationSelect from './index.vue'

const PopoverStub = defineComponent({
  name: 'ElPopover',
  props: {
    visible: Boolean,
  },
  emits: ['update:visible'],
  setup(props, { slots }) {
    return () => h('div', { class: 'el-popover-stub' }, [
      slots.reference?.(),
      h('div', { 'class': 'el-popover-content', 'data-visible': String(props.visible) }, slots.default?.()),
    ])
  },
})

const ScrollbarStub = defineComponent({
  name: 'ElScrollbar',
  setup(_, { slots }) {
    return () => h('div', { class: 'el-scrollbar-stub' }, slots.default?.())
  },
})

function createDeferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((res) => {
    resolve = res
  })
  return { promise, resolve }
}

function mountSelect(api: any, extraProps: Record<string, any> = {}) {
  return mount(PaginationSelect, {
    props: {
      modelValue: undefined,
      api,
      filterable: true,
      searchKey: 'productTitle',
      labelKey: 'productTitle',
      valueKey: 'productTitle',
      pageSize: 10,
      ...extraProps,
    },
    global: {
      stubs: {
        ElPopover: PopoverStub,
        ElScrollbar: ScrollbarStub,
      },
    },
  })
}

describe('paginationSelect', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('deduplicates repeated valueKey items and never leaks previous DOM nodes across searches', async () => {
    const api = vi.fn().mockImplementation(async (params: any) => {
      if (!params.productTitle) {
        return {
          list: [
            { id: 1, productTitle: '绝密航天步步高升单!' },
            { id: 2, productTitle: '绝密航天步步高升单!' },
            { id: 3, productTitle: '绝密航天步步高升单' },
            { id: 4, productTitle: '绝密航天步步高升单' },
          ],
          total: 4,
        }
      }
      if (params.productTitle === '绝密') {
        return {
          list: [
            { id: 1, productTitle: '绝密航天步步高升单!' },
            { id: 2, productTitle: '绝密航天步步高升单!' },
            { id: 3, productTitle: '绝密航天步步高升单' },
          ],
          total: 3,
        }
      }
      return {
        list: [{ id: 5, productTitle: '全新商品A' }],
        total: 1,
      }
    })

    const wrapper = mountSelect(api)
    await flushPromises()

    expect(wrapper.findAll('.pagination-select-option').map(n => n.text())).toEqual([
      '绝密航天步步高升单!',
      '绝密航天步步高升单',
    ])

    // 选中第一项后连续搜索
    await wrapper.findAll('.pagination-select-option')[0].trigger('click')
    await wrapper.setProps({ modelValue: '绝密航天步步高升单!' })

    const searchInput = wrapper.find('.pagination-select-search input')
    await searchInput.setValue('绝密')
    vi.advanceTimersByTime(300)
    await flushPromises()

    expect(wrapper.findAll('.pagination-select-option').map(n => n.text())).toEqual([
      '绝密航天步步高升单!',
      '绝密航天步步高升单',
    ])
    expect(wrapper.findAll('.pagination-select-option.is-selected')).toHaveLength(1)

    await searchInput.setValue('全新')
    vi.advanceTimersByTime(300)
    await flushPromises()

    expect(wrapper.findAll('.pagination-select-option').map(n => n.text())).toEqual(['全新商品A'])
    expect(wrapper.findAll('.pagination-select-option.is-selected')).toHaveLength(0)
    // 搜索其他关键词时触发框仍保留已选文案
    expect(wrapper.find('.pagination-select-text').text()).toBe('绝密航天步步高升单!')
  })

  it('does not drop a new search while loading and ignores stale out-of-order responses', async () => {
    const initial = createDeferred<{ list: any[], total: number }>()
    const firstSearch = createDeferred<{ list: any[], total: number }>()
    const secondSearch = createDeferred<{ list: any[], total: number }>()

    const api = vi.fn().mockImplementation((params: any) => {
      if (!params.productTitle) return initial.promise
      if (params.productTitle === '旧') return firstSearch.promise
      if (params.productTitle === '新') return secondSearch.promise
      return Promise.resolve({ list: [], total: 0 })
    })

    const wrapper = mountSelect(api)
    const searchInput = wrapper.find('.pagination-select-search input')

    // 初始加载尚未完成时发起第一次搜索，不应被 loading 拦掉
    await searchInput.setValue('旧')
    vi.advanceTimersByTime(300)
    expect(api).toHaveBeenCalledWith(expect.objectContaining({ productTitle: '旧', pageNo: 1 }))

    // 第一次搜索尚未完成时发起第二次搜索
    await searchInput.setValue('新')
    vi.advanceTimersByTime(300)
    expect(api).toHaveBeenCalledWith(expect.objectContaining({ productTitle: '新', pageNo: 1 }))

    // 较晚的第二次搜索先返回
    secondSearch.resolve({ list: [{ id: 2, productTitle: '新结果' }], total: 1 })
    await flushPromises()
    expect(wrapper.findAll('.pagination-select-option').map(n => n.text())).toEqual(['新结果'])

    // 较早的请求晚返回，不能覆盖当前结果
    firstSearch.resolve({ list: [{ id: 1, productTitle: '旧结果' }], total: 1 })
    initial.resolve({ list: [{ id: 0, productTitle: '初始结果' }], total: 1 })
    await flushPromises()
    expect(wrapper.findAll('.pagination-select-option').map(n => n.text())).toEqual(['新结果'])
  })

  it('does not paginate repeatedly to locate an unrelated selected value while searching', async () => {
    const api = vi.fn().mockImplementation(async (params: any) => {
      if (!params.productTitle) {
        return {
          list: [{ id: 1, productTitle: '已选商品' }],
          total: 20,
        }
      }
      return {
        list: [{ id: 2, productTitle: `匹配结果-${params.pageNo}` }],
        total: 20,
      }
    })

    const wrapper = mountSelect(api, { modelValue: '已选商品', pageSize: 1 })
    await flushPromises()
    api.mockClear()

    const searchInput = wrapper.find('.pagination-select-search input')
    await searchInput.setValue('匹配')
    vi.advanceTimersByTime(300)
    await flushPromises()

    expect(api).toHaveBeenCalledTimes(1)
    expect(api).toHaveBeenCalledWith(expect.objectContaining({ productTitle: '匹配', pageNo: 1 }))
  })

  it('cancels pending search debounce when clearing search', async () => {
    const api = vi.fn().mockResolvedValue({ list: [{ id: 1, productTitle: '默认商品' }], total: 1 })
    const wrapper = mountSelect(api)
    await flushPromises()
    api.mockClear()

    const searchInput = wrapper.find('.pagination-select-search input')
    await searchInput.setValue('关键词')
    // 立即触发 clear（模拟点击清除按钮）
    wrapper.findComponent({ name: 'ElInput' }).vm.$emit('clear')
    await flushPromises()

    expect(api).toHaveBeenCalledTimes(1)
    expect(api.mock.calls[0][0].productTitle).toBeUndefined()

    vi.advanceTimersByTime(500)
    await flushPromises()
    expect(api).toHaveBeenCalledTimes(1)
  })
})
