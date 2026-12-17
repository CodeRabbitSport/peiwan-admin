<script setup lang="ts">
import type { ScrollbarDirection } from 'element-plus'

import { ArrowDown, Close } from '@element-plus/icons-vue'
import { computed, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch } from 'vue'

/** 分页下拉选择器 */
defineOptions({ name: 'PaginationSelect' })

const props = withDefaults(defineProps<Props>(), {
  modelValue: undefined,
  placeholder: '请选择',
  clearable: true,
  disabled: false,
  multiple: false,
  labelKey: 'name',
  valueKey: 'id',
  pageSize: 20,
  extraParams: () => ({}),
  width: '240px',
  filterable: false,
  searchKey: 'keyword',
})

const emit = defineEmits<{
  (e: 'update:modelValue', val: number | string | number[] | string[] | null): void
  (e: 'change', val: number | string | number[] | string[] | null): void
}>()

interface Props {
  modelValue?: number | string | number[] | string[] | null
  placeholder?: string
  clearable?: boolean
  disabled?: boolean
  multiple?: boolean
  // API 请求函数，需要返回 { list: any[], total: number }
  api: (params: { pageNo: number, pageSize: number, [key: string]: any }) => Promise<{ list: any[], total: number }>
  // 选项的 label 字段名
  labelKey?: string
  // 选项的 value 字段名
  valueKey?: string
  // 每页数量
  pageSize?: number
  // 额外的查询参数
  extraParams?: Record<string, any>
  // 下拉框宽度
  width?: string
  // 是否可搜索
  filterable?: boolean
  // 搜索参数的键名
  searchKey?: string
}

const options = ref<any[]>([])
const loading = shallowRef(false)
const hasMore = shallowRef(true)
const currentPage = shallowRef(1)
const total = shallowRef(0)
const visible = shallowRef(false)
const searchQuery = shallowRef('')

let searchTimer: ReturnType<typeof setTimeout> | undefined
let requestSeq = 0
let loadedCount = 0

function clearSearchTimer() {
  if (searchTimer !== undefined) {
    clearTimeout(searchTimer)
    searchTimer = undefined
  }
}

onBeforeUnmount(() => {
  clearSearchTimer()
  requestSeq++
})

// 内部存储当前选中的值，用于立即显示，不依赖父组件的异步更新
const _selectedValue = ref<number | string | number[] | string[] | null>(props.modelValue ?? null)
// 缓存已选中项的展示文案，避免搜索过滤/重置列表时触发框文案闪空
const selectedLabelMap = reactive(new Map<string | number, string>())

function isEmptyValue(val: unknown): val is null | undefined | '' {
  return val === null || val === undefined || val === ''
}

const hasSelectedValue = computed(() => {
  if (props.multiple) {
    return Array.isArray(_selectedValue.value) && _selectedValue.value.length > 0
  }
  return !isEmptyValue(_selectedValue.value)
})

function rememberOptionLabel(option: any) {
  const val = option?.[props.valueKey]
  const label = option?.[props.labelKey]
  if (val !== null && val !== undefined && label !== undefined) {
    selectedLabelMap.set(val, String(label))
  }
}

function getOptionKey(option: any, index: number) {
  const val = option?.[props.valueKey]
  return val !== null && val !== undefined ? `${typeof val}:${String(val)}` : `idx:${index}`
}

function getOptionLabel(val: number | string) {
  const option = options.value.find(opt => opt[props.valueKey] === val)
  if (option) return option[props.labelKey]
  if (selectedLabelMap.has(val)) return selectedLabelMap.get(val)
  return props.valueKey === props.labelKey ? String(val) : ''
}

function mergeUniqueOptions(base: any[], incoming: any[]) {
  const seen = new Set(base.map(opt => opt?.[props.valueKey]))
  const merged = [...base]
  for (const item of incoming) {
    const val = item?.[props.valueKey]
    if (val !== null && val !== undefined && seen.has(val)) continue
    if (val !== null && val !== undefined) seen.add(val)
    merged.push(item)
  }
  return merged
}

function syncSelectedLabelsFromOptions() {
  if (!hasSelectedValue.value) return
  if (props.multiple && Array.isArray(_selectedValue.value)) {
    for (const val of _selectedValue.value) {
      const option = options.value.find(opt => opt[props.valueKey] === val)
      if (option) rememberOptionLabel(option)
    }
  }
  else if (!isEmptyValue(_selectedValue.value)) {
    const option = options.value.find(opt => opt[props.valueKey] === _selectedValue.value)
    if (option) rememberOptionLabel(option)
  }
}

// 获取选中项的显示文本
const selectedLabel = computed(() => {
  if (props.multiple) {
    if (Array.isArray(_selectedValue.value) && _selectedValue.value.length > 0) {
      return _selectedValue.value
        .map(val => getOptionLabel(val) || val)
        .join(', ')
    }
    return ''
  }
  if (isEmptyValue(_selectedValue.value) || Array.isArray(_selectedValue.value)) return ''
  return getOptionLabel(_selectedValue.value)
})

// 检查选中值是否在选项列表中
function isSelectedValueInOptions() {
  if (!hasSelectedValue.value) return true
  if (props.multiple) {
    if (!Array.isArray(_selectedValue.value)) return true
    return _selectedValue.value.every(val => options.value.some(opt => opt[props.valueKey] === val))
  }
  return options.value.some(opt => opt[props.valueKey] === _selectedValue.value)
}

// 加载单页数据
async function loadPageData(pageNo: number, keyword: string) {
  const params: { pageNo: number, pageSize: number, [key: string]: any } = {
    pageNo,
    pageSize: props.pageSize,
    ...props.extraParams,
  }
  // 如果开启搜索且有搜索关键词，添加搜索参数
  if (props.filterable && keyword) {
    params[props.searchKey] = keyword
  }
  const data = await props.api(params)
  return {
    list: data.list || [],
    total: data.total || 0,
  }
}

// 补齐未在当前页中的已选中项（仅在无搜索词时使用）
async function ensureSelectedOptionsLoaded(seq: number, keyword: string) {
  if (keyword || !hasSelectedValue.value || isSelectedValueInOptions() || !hasMore.value) return
  while (!isSelectedValueInOptions() && hasMore.value) {
    if (seq !== requestSeq) return
    currentPage.value++
    const { list: moreList, total: moreTotal } = await loadPageData(currentPage.value, keyword)
    if (seq !== requestSeq) return
    total.value = moreTotal
    loadedCount += moreList.length
    options.value = mergeUniqueOptions(options.value, moreList)
    syncSelectedLabelsFromOptions()
    hasMore.value = loadedCount < total.value && moreList.length > 0
  }
}

// 加载数据
async function loadData(reset = false) {
  if (!reset && (loading.value || !hasMore.value)) {
    return
  }

  const seq = ++requestSeq
  const keyword = searchQuery.value.trim()
  loading.value = true

  if (reset) {
    options.value = []
    currentPage.value = 1
    loadedCount = 0
    hasMore.value = true
  }
  else {
    currentPage.value++
  }

  try {
    const { list: newList, total: newTotal } = await loadPageData(currentPage.value, keyword)
    if (seq !== requestSeq) return

    total.value = newTotal
    loadedCount += newList.length
    options.value = reset
      ? mergeUniqueOptions([], newList)
      : mergeUniqueOptions(options.value, newList)
    syncSelectedLabelsFromOptions()

    // 按接口实际返回条数判断是否还有更多，避免去重后重复翻页
    hasMore.value = loadedCount < total.value && newList.length > 0

    if (reset) {
      await ensureSelectedOptionsLoaded(seq, keyword)
    }
  }
  catch (error) {
    if (seq !== requestSeq) return
    console.error('加载选项失败:', error)
    if (reset) {
      options.value = []
      hasMore.value = false
    }
  }
  finally {
    if (seq === requestSeq) {
      loading.value = false
    }
  }
}

// 滚动到底部时加载更多
function handleEndReached(direction: ScrollbarDirection) {
  if (direction === 'bottom' && hasMore.value && !loading.value) {
    loadData(false)
  }
}

// 清空选择
function handleClear() {
  const newValue = (props.multiple ? [] : null) as any
  _selectedValue.value = newValue
  emit('update:modelValue', newValue)
  emit('change', newValue)
}

// 选择选项
function handleSelect(option: any) {
  rememberOptionLabel(option)
  if (props.multiple) {
    const currentValue = Array.isArray(_selectedValue.value) ? [..._selectedValue.value] : []
    const optionValue = option[props.valueKey]
    const index = currentValue.indexOf(optionValue)
    if (index > -1) {
      currentValue.splice(index, 1)
    }
    else {
      currentValue.push(optionValue)
    }
    const newValue = currentValue as number[] | string[]
    _selectedValue.value = newValue
    emit('update:modelValue', newValue)
    emit('change', newValue)
  }
  else {
    const newValue = option[props.valueKey] as number | string
    _selectedValue.value = newValue
    emit('update:modelValue', newValue)
    emit('change', newValue)
    visible.value = false
  }
}

// 判断选项是否被选中
function isSelected(option: any) {
  if (props.multiple) {
    const currentValue = Array.isArray(_selectedValue.value) ? _selectedValue.value : ([] as (number | string)[])
    return currentValue.includes(option[props.valueKey] as number | string)
  }
  else {
    return _selectedValue.value === option[props.valueKey]
  }
}

// 处理搜索输入
function handleSearchInput(value: string) {
  searchQuery.value = value
  clearSearchTimer()
  // 防抖：300ms 后执行搜索
  searchTimer = setTimeout(() => {
    searchTimer = undefined
    void loadData(true)
  }, 300)
}

// 回车立即搜索
function handleSearchEnter() {
  clearSearchTimer()
  void loadData(true)
}

// 清空搜索
function clearSearch() {
  clearSearchTimer()
  searchQuery.value = ''
  void loadData(true)
}

// 组件挂载时加载数据
onMounted(() => {
  void loadData(true)
})

// 监听 extraParams 变化，重新加载数据
watch(
  () => props.extraParams,
  () => {
    void loadData(true)
  },
  { deep: true },
)

// 监听下拉框打开，重新加载数据
watch(visible, (val) => {
  if (val) {
    void loadData(true)
  }
  else {
    clearSearchTimer()
    requestSeq++
    loading.value = false
    // 关闭时清空搜索
    if (props.filterable) {
      searchQuery.value = ''
    }
  }
})

// 监听 modelValue 变化，同步内部值并在已加载且未搜索时按需补齐选项
watch(
  () => props.modelValue,
  async (newVal) => {
    _selectedValue.value = newVal ?? null
    syncSelectedLabelsFromOptions()
    const keyword = searchQuery.value.trim()
    if (!keyword && loadedCount > 0 && hasSelectedValue.value && !isSelectedValueInOptions() && !loading.value && hasMore.value) {
      const seq = requestSeq
      loading.value = true
      try {
        await ensureSelectedOptionsLoaded(seq, keyword)
      }
      catch (error) {
        if (seq === requestSeq) {
          console.error('加载选项失败:', error)
        }
      }
      finally {
        if (seq === requestSeq) {
          loading.value = false
        }
      }
    }
  },
  { immediate: true },
)

// 暴露刷新方法，允许外部手动刷新
defineExpose({
  refresh: () => loadData(true),
  loadMore: () => loadData(false),
})
</script>

<template>
  <div :style="{ width }" class="pagination-select-wrapper">
    <el-popover
      v-model:visible="visible"
      :width="width"
      placement="bottom-start"
      trigger="click"
      popper-class="pagination-select-popover"
    >
      <template #reference>
        <div
          class="pagination-select-input"
          :class="{ 'is-disabled': disabled, 'is-multiple': multiple }"
        >
          <div v-if="multiple" class="pagination-select-tags">
            <el-tag
              v-for="val in (Array.isArray(_selectedValue) ? _selectedValue : [])"
              :key="val"
              closable
              size="small"
              @close="handleSelect({ [valueKey]: val } as any)"
            >
              {{ getOptionLabel(val) || val }}
            </el-tag>
            <span
              v-if="!_selectedValue || (Array.isArray(_selectedValue) && _selectedValue.length === 0)"
              class="pagination-select-placeholder"
            >
              {{ placeholder }}
            </span>
          </div>
          <div v-else class="pagination-select-single">
            <span v-if="selectedLabel" class="pagination-select-text">{{ selectedLabel }}</span>
            <span v-else class="pagination-select-placeholder">{{ placeholder }}</span>
          </div>
          <span class="pagination-select-suffix">
            <el-icon
              v-if="clearable && hasSelectedValue && !disabled" class="pagination-select-clear"
              @click.stop="handleClear"
            >
              <Close />
            </el-icon>
            <el-icon class="pagination-select-arrow" :class="{ 'is-reverse': visible }">
              <ArrowDown />
            </el-icon>
          </span>
        </div>
      </template>
      <div v-if="filterable" class="pagination-select-search">
        <el-input
          v-model="searchQuery"
          placeholder="请输入搜索关键词"
          clearable
          size="small"
          @input="handleSearchInput"
          @clear="clearSearch"
          @keydown.enter.prevent="handleSearchEnter"
        />
      </div>
      <el-scrollbar height="300px" @end-reached="handleEndReached">
        <div class="pagination-select-options">
          <div
            v-for="(option, index) in options" :key="getOptionKey(option, index)" class="pagination-select-option"
            :class="{ 'is-selected': isSelected(option), 'is-multiple': multiple }" @click="handleSelect(option)"
          >
            <el-checkbox v-if="multiple" :model-value="isSelected(option)" @click.stop />
            <span class="pagination-select-option-label">{{ option[labelKey] }}</span>
          </div>
          <div v-if="loading" class="pagination-select-loading">
            加载中...
          </div>
          <div v-if="!hasMore && options.length > 0" class="pagination-select-no-more">
            没有更多数据了
          </div>
          <div v-if="!loading && options.length === 0" class="pagination-select-empty">
            暂无数据
          </div>
        </div>
      </el-scrollbar>
    </el-popover>
  </div>
</template>

<style scoped>
.pagination-select-wrapper {
  position: relative;
}

.pagination-select-input {
  position: relative;
  display: flex;
  align-items: center;
  min-height: 32px;
  padding: 0 30px 0 11px;
  background-color: var(--el-fill-color-blank);
  border: 1px solid var(--el-border-color);
  border-radius: var(--el-border-radius-base);
  cursor: pointer;
  transition: border-color 0.2s cubic-bezier(0.645, 0.045, 0.355, 1);
}

.pagination-select-input:hover:not(.is-disabled) {
  border-color: var(--el-border-color-hover);
}

.pagination-select-input.is-disabled {
  background-color: var(--el-disabled-bg-color);
  border-color: var(--el-disabled-border-color);
  cursor: not-allowed;
  color: var(--el-disabled-text-color);
}

.pagination-select-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  width: 100%;
  padding: 2px 0;
}

.pagination-select-single {
  width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pagination-select-text {
  color: var(--el-text-color-regular);
}

.pagination-select-placeholder {
  color: var(--el-text-color-placeholder);
}

.pagination-select-suffix {
  position: absolute;
  right: 8px;
  display: flex;
  align-items: center;
  gap: 4px;
}

.pagination-select-clear {
  cursor: pointer;
  color: var(--el-text-color-placeholder);
  transition: color 0.2s;
}

.pagination-select-clear:hover {
  color: var(--el-text-color-regular);
}

.pagination-select-arrow {
  transition: transform 0.3s;
  color: var(--el-text-color-placeholder);
}

.pagination-select-arrow.is-reverse {
  transform: rotate(180deg);
}

.pagination-select-options {
  padding: 4px 0;
}

.pagination-select-option {
  display: flex;
  align-items: center;
  padding: 8px 12px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.pagination-select-option:hover {
  background-color: var(--el-fill-color-light);
}

.pagination-select-option.is-selected {
  color: var(--el-color-primary);
  background-color: var(--el-color-primary-light-9);
}

.pagination-select-option.is-multiple {
  gap: 8px;
}

.pagination-select-option-label {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pagination-select-loading,
.pagination-select-no-more,
.pagination-select-empty {
  padding: 12px;
  text-align: center;
  color: var(--el-text-color-placeholder);
  font-size: 12px;
}

.pagination-select-search {
  padding: 8px 12px;
  border-bottom: 1px solid var(--el-border-color-lighter);
}
</style>

<style>
.pagination-select-popover {
  padding: 4px 0 !important;
}
</style>
