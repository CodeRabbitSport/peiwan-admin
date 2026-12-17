<script setup lang="ts">
import { Search } from '@element-plus/icons-vue'
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'

import UserInfoPickerDialog from './UserInfoPickerDialog.vue'

interface Emits {
  (e: 'update:modelValue', value: string | number | undefined): void
  (e: 'change', value: string | number | undefined, user?: any): void
}

const props = withDefaults(defineProps<{
  modelValue?: string | number | null
  placeholder?: string
  clearable?: boolean
  disabled?: boolean
  readonly?: boolean
  appendButtonIcon?: string
  categoryType?: 1 | 2
  categoryId?: number
}>(), {
  clearable: true,
  disabled: false,
  readonly: false,
  placeholder: '请选择用户',
  appendButtonIcon: 'ep:search',
})

const emit = defineEmits<Emits>()

const pickerRef = ref<InstanceType<typeof UserInfoPickerDialog> | null>(null)
const internalValue = shallowRef<string | number | undefined>(props.modelValue ?? undefined)
const selectedUser = shallowRef<any>(null)
const isFocused = shallowRef(false)

let changeTimer: ReturnType<typeof setTimeout> | undefined

function clearPendingChange() {
  if (changeTimer !== undefined) {
    clearTimeout(changeTimer)
    changeTimer = undefined
  }
}

function scheduleChange(val: string | number | undefined) {
  clearPendingChange()
  changeTimer = setTimeout(() => {
    changeTimer = undefined
    emit('change', val)
  }, 300)
}

onBeforeUnmount(clearPendingChange)

watch(() => props.modelValue, (val) => {
  clearPendingChange()
  const normalized = val === '' || val === null ? undefined : val
  internalValue.value = normalized
  if (selectedUser.value == null || String(selectedUser.value.id) !== String(normalized ?? '')) {
    selectedUser.value = null
  }
})

const displayValue = computed(() => {
  if ((!isFocused.value || props.readonly) && selectedUser.value?.nickname) {
    return selectedUser.value.nickname
  }
  return internalValue.value == null ? '' : String(internalValue.value)
})

function handleInput(value: string) {
  if (props.readonly || props.disabled) return
  const digits = value.replace(/\D+/g, '')
  const normalized = digits || undefined
  if (String(internalValue.value ?? '') === String(normalized ?? '')) return
  internalValue.value = normalized
  selectedUser.value = null
  emit('update:modelValue', normalized)
  scheduleChange(normalized)
}

function handleEnter() {
  if (props.disabled) return
  clearPendingChange()
  emit('change', internalValue.value, selectedUser.value ?? undefined)
}

function handleClear() {
  clearPendingChange()
  internalValue.value = undefined
  selectedUser.value = null
  emit('update:modelValue', undefined)
  emit('change', undefined)
}

function handleOpen() {
  if (props.disabled) return
  const raw = internalValue.value
  const parsed = raw !== undefined && raw !== '' ? Number(raw) : undefined
  const preselectedId = parsed !== undefined && !Number.isNaN(parsed) ? parsed : undefined
  pickerRef.value?.open(preselectedId, props.categoryType, props.categoryId)
}

function handleConfirm(user: any) {
  clearPendingChange()
  selectedUser.value = user
  internalValue.value = user?.id
  emit('update:modelValue', user?.id)
  emit('change', user?.id, user)
}
</script>

<template>
  <div class="user-select-input">
    <el-input
      :model-value="displayValue"
      :placeholder="placeholder"
      :clearable="clearable && !readonly"
      :disabled="disabled"
      :readonly="readonly"
      inputmode="numeric"
      @focus="isFocused = true"
      @blur="isFocused = false"
      @input="handleInput"
      @clear="handleClear"
      @keydown.enter.prevent="handleEnter"
    >
      <template #append>
        <el-button :icon="Search" :disabled="disabled" @click="handleOpen" />
      </template>
    </el-input>
    <UserInfoPickerDialog ref="pickerRef" @confirm="handleConfirm" />
  </div>
</template>

<style scoped>
.user-select-input {
  width: 100%;
}
</style>
