import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'

import UserSelectInput from './index.vue'

const pickerOpenSpy = vi.fn()

const PickerDialogStub = defineComponent({
  name: 'UserInfoPickerDialog',
  emits: ['confirm'],
  setup(_, { expose }) {
    expose({ open: pickerOpenSpy })
    return () => h('div', { class: 'picker-dialog-stub' })
  },
})

function mountUserSelectInput(props: Record<string, any> = {}) {
  return mount(UserSelectInput, {
    props,
    global: {
      stubs: {
        UserInfoPickerDialog: PickerDialogStub,
      },
    },
  })
}

describe('userSelectInput', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    pickerOpenSpy.mockReset()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('supports direct numeric ID input with immediate modelValue update and debounced change', async () => {
    const wrapper = mountUserSelectInput({ modelValue: undefined })
    const input = wrapper.find('input')

    await input.setValue('10582')

    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['10582'])
    expect(wrapper.emitted('change')).toBeUndefined()

    vi.advanceTimersByTime(300)
    expect(wrapper.emitted('change')?.[0]).toEqual(['10582'])
  })

  it('normalizes pasted text to digits and empty input to undefined', async () => {
    const wrapper = mountUserSelectInput({ modelValue: '100' })
    const input = wrapper.find('input')

    await input.setValue('ID: 2048 ')
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['2048'])

    await input.setValue('')
    expect(wrapper.emitted('update:modelValue')?.[1]).toEqual([undefined])

    vi.advanceTimersByTime(300)
    expect(wrapper.emitted('change')).toHaveLength(1)
    expect(wrapper.emitted('change')?.[0]).toEqual([undefined])
  })

  it('flushes change immediately on Enter without firing duplicate debounced change', async () => {
    const wrapper = mountUserSelectInput({ modelValue: undefined })
    const input = wrapper.find('input')

    await input.setValue('8899')
    await input.trigger('keydown.enter')

    expect(wrapper.emitted('change')).toHaveLength(1)
    expect(wrapper.emitted('change')?.[0]).toEqual(['8899', undefined])

    vi.advanceTimersByTime(500)
    expect(wrapper.emitted('change')).toHaveLength(1)
  })

  it('displays nickname after dialog selection and switches to numeric ID on focus for editing', async () => {
    const wrapper = mountUserSelectInput({ modelValue: undefined, categoryType: 2 })
    const appendBtn = wrapper.find('.el-input-group__append button')

    await appendBtn.trigger('click')
    expect(pickerOpenSpy).toHaveBeenCalledWith(undefined, 2, undefined)

    const picker = wrapper.findComponent(PickerDialogStub)
    picker.vm.$emit('confirm', { id: 6601, nickname: '王牌打手' })
    await wrapper.vm.$nextTick()

    const input = wrapper.find('input')
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([6601])
    expect(wrapper.emitted('change')?.[0]).toEqual([6601, { id: 6601, nickname: '王牌打手' }])
    expect(input.element.value).toBe('王牌打手')

    // Focusing shows numeric ID so user can copy/edit without mixing nickname text
    await input.trigger('focus')
    expect(input.element.value).toBe('6601')

    await input.trigger('blur')
    expect(input.element.value).toBe('王牌打手')
  })

  it('clears display and selected user when external modelValue resets to undefined or null', async () => {
    const wrapper = mountUserSelectInput({ modelValue: undefined })
    const picker = wrapper.findComponent(PickerDialogStub)
    picker.vm.$emit('confirm', { id: 6601, nickname: '王牌打手' })
    await wrapper.setProps({ modelValue: 6601 })
    expect(wrapper.find('input').element.value).toBe('王牌打手')

    await wrapper.setProps({ modelValue: undefined })
    expect(wrapper.find('input').element.value).toBe('')

    picker.vm.$emit('confirm', { id: 7702, nickname: '测试用户' })
    await wrapper.setProps({ modelValue: 7702 })
    expect(wrapper.find('input').element.value).toBe('测试用户')

    await wrapper.setProps({ modelValue: null })
    expect(wrapper.find('input').element.value).toBe('')
  })
})
