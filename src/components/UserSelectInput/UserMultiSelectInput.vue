<script setup lang="ts">
import { CloseBold, Search } from '@element-plus/icons-vue'

import UserInfoMultiPickerDialog from './UserInfoMultiPickerDialog.vue'

interface Emits {
  (e: 'update:modelValue', value: Array<string | number> | string | number | undefined): void
  (e: 'change', value: Array<string | number> | string | number | undefined, users?: any[] | any): void
}

const props = withDefaults(defineProps<{
  modelValue?: Array<string | number> | string | number
  placeholder?: string
  clearable?: boolean
  disabled?: boolean
  appendButtonIcon?: string
  multiple?: boolean // 是否多选，默认true
  categoryType?: 1 | 2 // 用户分类类型：1-陪玩，2-打手
}>(), {
  clearable: true,
  disabled: false,
  placeholder: '请选择用户',
  appendButtonIcon: 'ep:search',
  multiple: true,
})

const emit = defineEmits<Emits>()

const pickerRef = ref<InstanceType<typeof UserInfoMultiPickerDialog> | null>(null)
const internalValue = ref<Array<string | number>>([])
const selectedUsers = ref<any[]>([])
const displayTagValues = ref<string[]>([])

// 初始化值
function initInternalValue() {
  if (props.multiple) {
    internalValue.value = (Array.isArray(props.modelValue) ? props.modelValue : (props.modelValue ? [props.modelValue] : [])) as Array<string | number>
  }
  else {
    internalValue.value = (props.modelValue ? [props.modelValue as string | number] : []) as Array<string | number>
  }
  displayTagValues.value = internalValue.value.map(v => String(v))
}
initInternalValue()

watch(() => props.modelValue, (val) => {
  if (props.multiple) {
    internalValue.value = (Array.isArray(val) ? val : (val ? [val] : [])) as Array<string | number>
  }
  else {
    internalValue.value = (val ? [val as string | number] : []) as Array<string | number>
  }
  if (!internalValue.value.length) selectedUsers.value = []
  // 外部变更时，清空名称展示，等待用户重新选择
  if (!selectedUsers.value.length) displayTagValues.value = (internalValue.value || []).map(v => String(v))
})

// tags values for input-tag (string[] only) -> 显示昵称
const tagValues = computed(() => displayTagValues.value)

// input-tag 直接维护 modelValue，无需手动解析输入

function handleClear() {
  internalValue.value = []
  selectedUsers.value = []
  displayTagValues.value = []
  const emitValue = props.multiple ? [] : undefined
  emit('update:modelValue', emitValue)
  emit('change', emitValue)
}

function handleOpen() {
  const preIds = internalValue.value.map(v => Number(v)).filter(v => !Number.isNaN(v))
  pickerRef.value?.open(preIds as number[], props.multiple)
}

function handleConfirm(users: any[]) {
  if (!props.multiple) {
    // 单选模式：只取第一个
    const user = users[0]
    if (user) {
      selectedUsers.value = [user]
      internalValue.value = [user.id]
      displayTagValues.value = [user.nickname || String(user.id)]
      emit('update:modelValue', user.id)
      emit('change', user.id, user)
    }
    else {
      handleClear()
    }
  }
  else {
    // 多选模式
    selectedUsers.value = users
    const ids = users.map(u => u.id)
    internalValue.value = ids
    displayTagValues.value = users.map(u => u.nickname || String(u.id))
    emit('update:modelValue', ids)
    emit('change', ids, users)
  }
}

function handleTagUpdate(val: string[]) {
  if (val.length > displayTagValues.value.length) {
    const addedRaw = val.slice(displayTagValues.value.length)
    const addedIds: Array<string | number> = []
    for (const raw of addedRaw) {
      const digits = String(raw).replace(/\D+/g, '')
      if (!digits) continue
      const id = Number.isSafeInteger(Number(digits)) ? Number(digits) : digits
      if (!internalValue.value.some(existing => String(existing) === String(id))
        && !addedIds.some(existing => String(existing) === String(id))) {
        addedIds.push(id)
      }
    }
    if (!addedIds.length) {
      displayTagValues.value = [...displayTagValues.value]
      return
    }
    if (!props.multiple) {
      const id = addedIds[addedIds.length - 1]
      const user = { id }
      selectedUsers.value = [user]
      internalValue.value = [id]
      displayTagValues.value = [String(id)]
      emit('update:modelValue', id)
      emit('change', id, user)
      return
    }
    const newUsers = addedIds.map(id => ({ id }))
    selectedUsers.value = [...selectedUsers.value, ...newUsers]
    internalValue.value = [...internalValue.value, ...addedIds]
    displayTagValues.value = [...displayTagValues.value, ...addedIds.map(String)]
    emit('update:modelValue', internalValue.value)
    emit('change', internalValue.value, selectedUsers.value)
    return
  }

  // 删除 tag：按标签对应项保留 ID 与已选用户
  const remainingCounts = new Map<string, number>()
  for (const tag of val) {
    remainingCounts.set(tag, (remainingCounts.get(tag) || 0) + 1)
  }
  const nextIds: Array<string | number> = []
  const nextTags: string[] = []
  displayTagValues.value.forEach((tag, idx) => {
    const count = remainingCounts.get(tag) || 0
    if (count > 0 && idx < internalValue.value.length) {
      remainingCounts.set(tag, count - 1)
      nextIds.push(internalValue.value[idx])
      nextTags.push(tag)
    }
  })
  const keptIdSet = new Set(nextIds.map(String))
  selectedUsers.value = selectedUsers.value.filter(u => keptIdSet.has(String(u.id)))
  internalValue.value = nextIds
  displayTagValues.value = nextTags

  if (!props.multiple) {
    const emitValue = nextIds.length > 0 ? nextIds[0] : undefined
    const emitUser = selectedUsers.value.length > 0 ? selectedUsers.value[0] : undefined
    emit('update:modelValue', emitValue)
    emit('change', emitValue, emitUser)
  }
  else {
    emit('update:modelValue', internalValue.value)
    emit('change', internalValue.value, selectedUsers.value)
  }
}
</script>

<template>
  <div class="user-select-input">
    <el-input-tag
      :model-value="tagValues"
      :placeholder="placeholder"
      :disabled="disabled"
      class="!w-full"
      @update:model-value="handleTagUpdate"
    >
      <template #suffix>
        <el-button :icon="Search" :disabled="disabled" link @click="handleOpen" />
        <el-button :icon="CloseBold" :disabled="disabled" link @click="handleClear" />
      </template>
    </el-input-tag>
    <UserInfoMultiPickerDialog ref="pickerRef" :multiple="multiple" :category-type="categoryType" @confirm="handleConfirm" />
  </div>
</template>

<style scoped>
.user-select-input {
  width: 100%;
}
</style>
