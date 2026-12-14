<script setup lang="ts">
import type { OrderRecord, OrderType } from './orderTypes'

import { AccOrder_auditOrderComplete } from '@/api/gamer/accorder'
import { ServiceOrder_auditOrderComplete } from '@/api/gamer/serviceorder'
import { hasPermission } from '@/directives/permission/hasPermi'

const props = defineProps<{ type: OrderType }>()
const emit = defineEmits<{ success: [] }>()
const message = useMessage()
const visible = ref(false)
const submitting = ref(false)
const order = ref<OrderRecord>()
const reason = ref('')

function open(row: OrderRecord) {
  const permission = props.type === 'companion' ? 'gamer:acc-order:audit-complete' : 'gamer:service-order:audit-complete'
  if (submitting.value || row.canManageOrder === false || !hasPermission([permission])) return
  order.value = { ...row }
  reason.value = ''
  visible.value = true
}

function beforeClose(done: () => void) {
  if (!submitting.value) done()
}

async function submit() {
  if (submitting.value || !order.value) return
  const trimmed = reason.value.trim()
  if (!trimmed) {
    message.warning('请填写驳回原因')
    return
  }
  if (trimmed.length > 200) return
  submitting.value = true
  try {
    const payload = {
      orderId: order.value.id,
      retoreToUnComplete: true,
      rejectReason: trimmed,
    }
    if (props.type === 'companion') await AccOrder_auditOrderComplete(payload)
    else await ServiceOrder_auditOrderComplete(payload)
    visible.value = false
    message.success('已驳回结单')
    emit('success')
  }
  finally {
    submitting.value = false
  }
}

onDeactivated(() => {
  visible.value = false
})

defineExpose({ open })
</script>

<template>
  <el-dialog
    v-model="visible"
    title="驳回结单"
    width="min(520px, 92vw)"
    append-to-body
    destroy-on-close
    :before-close="beforeClose"
    :close-on-click-modal="false"
  >
    <p class="mb-2 text-sm text-[var(--el-text-color-regular)]">
      订单号：{{ order?.orderNo || order?.id }}
    </p>
    <p class="mb-3 text-xs text-[var(--el-text-color-secondary)]">
      驳回后将清空已上传的结单凭证与结单时间，接单人需重新上传结单。
    </p>
    <el-form label-width="80px" @submit.prevent="submit">
      <el-form-item label="驳回原因" required>
        <el-input
          v-model="reason"
          type="textarea"
          :rows="4"
          maxlength="200"
          show-word-limit
          aria-label="驳回原因"
          placeholder="请输入驳回原因"
          :disabled="submitting"
        />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button :disabled="submitting" @click="visible = false">
        取 消
      </el-button>
      <el-button
        type="primary"
        :loading="submitting"
        :disabled="!reason.trim() || reason.trim().length > 200"
        @click="submit"
      >
        确认驳回
      </el-button>
    </template>
  </el-dialog>
</template>
