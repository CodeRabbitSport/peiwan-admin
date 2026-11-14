<script setup lang="ts">
import type { OrderRecord, OrderType } from './orderTypes'

import { ElMessageBox } from 'element-plus'
import { cloneDeep } from 'lodash-es'

import type { AccOrder } from '@/api/gamer/accorder'
import { AccOrderApi } from '@/api/gamer/accorder'
import { hasPermission } from '@/directives/permission/hasPermi'

import { fieldOptions, fieldValue, getOrderFields } from './orderFields'

const props = defineProps<{ order: OrderRecord, type: OrderType }>()
const emit = defineEmits<{ success: [] }>()
const message = useMessage()
const query = ref('')
const editing = ref(false)
const saving = ref(false)
const draft = ref<Record<string, any>>({})
const fields = computed(() => getOrderFields(props.type))
const canEdit = computed(
  () =>
    props.type === 'companion'
    && props.order.canManageOrder !== false
    && hasPermission(['gamer:acc-order:update']),
)
const extraLabels: Record<string, string> = {
  createTime: '创建时间',
  updateTime: '更新时间',
  isRepeated: '是否复购',
  nickname: '下单用户昵称',
  avatar: '下单用户头像',
  mobile: '下单用户手机号',
  gameCard: '游戏名片',
  jackpotPrizeList: '盲盒信息',
  captainNickname: '队长昵称',
  captainAvatar: '队长头像',
  captainMobile: '队长手机号',
  acceptorList: '接单人列表',
}
const extensions = computed(() =>
  Object.keys(props.order)
    .filter(key => !fields.value.some(field => field.key === key))
    .map(key => ({
      key,
      label: extraLabels[key] || key,
      group: '其他返回字段',
      kind: 'text' as const,
    })),
)
const groups = computed(() => {
  const result: Record<string, typeof fields.value> = {}
  for (const field of [...fields.value, ...extensions.value]) {
    if (!`${field.label} ${field.key}`.toLowerCase().includes(query.value.trim().toLowerCase())) {
      continue
    }
    ;(result[field.group] ||= []).push(field)
  }
  return Object.entries(result).map(([label, items]) => ({ label, items }))
})
const dirty = computed(
  () =>
    editing.value
    && fields.value.some(
      field => JSON.stringify(draft.value[field.key]) !== JSON.stringify(props.order[field.key]),
    ),
)

async function confirmLeave() {
  if (saving.value) return false
  if (dirty.value) {
    try {
      await ElMessageBox.confirm('离开后将放弃本次未保存的字段修改。', '尚有未保存的修改', {
        confirmButtonText: '放弃修改',
        cancelButtonText: '继续编辑',
        type: 'warning',
      })
    }
    catch {
      return false
    }
  }
  editing.value = false
  draft.value = {}
  return true
}
function edit() {
  if (!canEdit.value) return
  draft.value = cloneDeep(props.order)
  editing.value = true
}
async function save() {
  if (!canEdit.value || saving.value) return
  if (
    !String(draft.value.orderNo || '').trim()
    || !draft.value.userId
    || !draft.value.categoryId
    || draft.value.orderStatus == null
    || draft.value.payStatus == null
  ) {
    message.warning('请填写订单号、下单用户、服务分类及订单和支付状态')
    return
  }
  if (
    fields.value.some(
      field =>
        field.kind === 'money'
        && draft.value[field.key] != null
        && !Number.isFinite(Number(draft.value[field.key])),
    )
  ) {
    message.warning('请检查金额是否有效')
    return
  }
  saving.value = true
  try {
    const payload = Object.fromEntries(
      fields.value.map(field => [field.key, draft.value[field.key]]),
    )
    await AccOrderApi.updateAccOrder({ ...payload, id: props.order.id } as AccOrder)
    editing.value = false
    message.success('订单字段已保存')
    emit('success')
  }
  finally {
    saving.value = false
  }
}
defineExpose({ confirmLeave })
</script>

<template>
  <section class="raw-fields">
    <header class="raw-toolbar">
      <div>
        <h3>
          原始业务字段 <el-tag size="small" type="info">
            {{ fields.length }} 项
          </el-tag>
        </h3><p>按业务分组保留原字段，补充信息列在下方</p>
      </div><div class="raw-toolbar-actions">
        <template v-if="editing">
          <el-button :disabled="saving" @click="confirmLeave">
            取消编辑
          </el-button><el-button type="primary" :loading="saving" @click="save">
            保存字段
          </el-button>
        </template><el-button v-else-if="canEdit" @click="edit">
          编辑原始字段
        </el-button><el-tag v-else type="info">
          只读
        </el-tag>
      </div>
    </header>
    <el-input
      v-model="query"
      clearable
      placeholder="搜索字段名称或原字段名"
      aria-label="搜索原始字段"
      class="raw-search"
    >
      <template #prefix>
        <Icon icon="ep:search" />
      </template>
    </el-input>
    <el-empty v-if="!groups.length" description="没有匹配的字段" :image-size="60" />
    <section v-for="group in groups" :key="group.label" class="raw-group">
      <h4>
        {{ group.label }} <small>{{ group.items.length }} 项</small>
      </h4><div class="raw-grid">
        <div
          v-for="field in group.items"
          :key="field.key"
          class="raw-field"
          :data-field-key="field.key"
        >
          <label :for="`order-field-${field.key}`">{{ field.label }}<span v-if="field.kind === 'money'">（元）</span></label>
          <template v-if="editing && group.label !== '其他返回字段'">
            <el-input-number
              v-if="field.kind === 'money'"
              :id="`order-field-${field.key}`"
              :model-value="draft[field.key] == null ? undefined : Number(draft[field.key]) / 100"
              :precision="2"
              :controls="false"
              :aria-label="`${field.label}（元）`"
              @update:model-value="
                (value) => (draft[field.key] = value == null ? undefined : Math.round(value * 100))
              "
            />
            <el-date-picker
              v-else-if="field.kind === 'time'"
              :id="`order-field-${field.key}`"
              v-model="draft[field.key]"
              type="datetime"
              value-format="YYYY-MM-DD HH:mm:ss"
              format="YYYY-MM-DD HH:mm:ss"
              :aria-label="field.label"
            />
            <el-select
              v-else-if="field.kind === 'select'"
              :id="`order-field-${field.key}`"
              v-model="draft[field.key]"
              clearable
              :aria-label="field.label"
            >
              <el-option
                v-for="option in fieldOptions(field.key)"
                :key="option.value"
                :label="option.label"
                :value="option.value"
              />
            </el-select>
            <el-input
              v-else-if="field.kind === 'textarea' || field.kind === 'json'"
              :id="`order-field-${field.key}`"
              v-model="draft[field.key]"
              type="textarea"
              :rows="2"
              :aria-label="field.label"
            />
            <el-input-number
              v-else-if="typeof order[field.key] === 'number'"
              :id="`order-field-${field.key}`"
              v-model="draft[field.key]"
              :controls="false"
              :aria-label="field.label"
            />
            <el-input
              v-else
              :id="`order-field-${field.key}`"
              v-model="draft[field.key]"
              :aria-label="field.label"
            />
          </template>
          <div v-else class="raw-value">
            {{ fieldValue(order, field.key, type) }}
          </div><small>{{ field.key }}</small>
        </div>
      </div>
    </section>
  </section>
</template>

<style scoped>
.raw-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  position: sticky;
  top: -24px;
  z-index: 2;
  padding: 15px 0;
  margin-top: -15px;
  background: var(--el-fill-color-lighter);
}
.raw-toolbar h3 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
}
.raw-toolbar p {
  margin: 7px 0 0;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
.raw-toolbar-actions {
  display: flex;
  flex-shrink: 0;
}
.raw-search {
  width: min(360px, 100%);
  margin-bottom: 18px;
}
.raw-group {
  padding: 0 20px 10px;
  margin-bottom: 18px;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-light);
  border-radius: 6px;
}
.raw-group h4 {
  display: flex;
  justify-content: space-between;
  margin: 0;
  padding: 16px 0;
  border-bottom: 1px solid var(--el-border-color-lighter);
  font-size: 13px;
  font-weight: 500;
}
.raw-group h4 small {
  font-weight: 400;
  color: var(--el-text-color-secondary);
}
.raw-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0 24px;
}
.raw-field {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 16px 0;
  min-width: 0;
  border-bottom: 1px solid var(--el-border-color-lighter);
}
.raw-field label {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
.raw-value {
  max-height: 180px;
  overflow: auto;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  line-height: 22px;
  font-size: 13px;
}
.raw-field small {
  color: var(--el-text-color-placeholder);
  font:
    10px/18px ui-monospace,
    monospace;
  overflow-wrap: anywhere;
}
.raw-field :deep(.el-input-number),
.raw-field :deep(.el-date-editor) {
  width: 100%;
}
@media (max-width: 1100px) {
  .raw-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 600px) {
  .raw-grid {
    grid-template-columns: 1fr;
  }
  .raw-toolbar {
    align-items: flex-start;
    flex-wrap: wrap;
  }
}
</style>
