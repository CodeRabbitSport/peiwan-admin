<script setup lang="ts">
import type { OrderRecord, OrderType } from './orderTypes'

import { ServiceOrderApi } from '@/api/gamer/serviceorder'
import { hasPermission } from '@/directives/permission/hasPermi'

import { isOrderCompensationEditable, orderMoney } from './orderTypes'

const props = defineProps<{ type: OrderType }>()
const emit = defineEmits<{ success: [] }>()
const message = useMessage()
const visible = ref(false)
const saving = ref(false)
const order = ref<OrderRecord>()
const amountText = ref('')
const originalCents = ref(0)

const parsedCents = computed<number | null>(() => {
  const trimmed = amountText.value.trim()
  if (!/^\d+(?:\.\d{1,2})?$/.test(trimmed))
    return null
  const cents = Math.round(Number(trimmed) * 100)
  return Number.isSafeInteger(cents) && cents >= 0 && cents <= 2147483647 ? cents : null
})

function open(row: OrderRecord) {
  if (saving.value || !isOrderCompensationEditable(row, props.type) || !hasPermission(['gamer:service-order:update']))
    return
  order.value = { ...row }
  const current = Math.max(0, Number(row.compensationAmount || 0))
  originalCents.value = current
  amountText.value = (current / 100).toFixed(2)
  visible.value = true
}

function beforeClose(done: () => void) {
  if (!saving.value)
    done()
}

async function save() {
  if (saving.value || !order.value || parsedCents.value === null)
    return
  if (parsedCents.value === originalCents.value) {
    visible.value = false
    return
  }
  saving.value = true
  try {
    await ServiceOrderApi.updateOrderCompensation({
      id: order.value.id,
      compensationAmount: parsedCents.value,
    })
    visible.value = false
    message.success('炸单金额已保存')
    emit('success')
  }
  finally {
    saving.value = false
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
    title="修改炸单金额"
    width="min(480px, 92vw)"
    append-to-body
    destroy-on-close
    :before-close="beforeClose"
    :close-on-click-modal="false"
  >
    <el-form label-width="110px">
      <el-form-item label="订单号">
        <span>{{ order?.orderNo || order?.id }}</span>
      </el-form-item>
      <el-form-item label="当前炸单金额">
        <strong>{{ orderMoney(originalCents) }}</strong>
      </el-form-item>
      <el-form-item label="新炸单金额">
        <el-input
          v-model="amountText"
          placeholder="请输入炸单金额，最多两位小数"
          :disabled="saving"
          aria-label="炸单金额"
        >
          <template #append>
            元 / 钻
          </template>
        </el-input>
      </el-form-item>
    </el-form>
    <el-alert
      type="info"
      :closable="false"
      show-icon
      title="后台修改的炸单金额由客服人工调整，仅更新本订单炸单补偿金额，不会进行打手余额或保证金扣除。"
    />
    <template #footer>
      <el-button :disabled="saving" @click="visible = false">
        取消
      </el-button>
      <el-button type="primary" :loading="saving" :disabled="parsedCents === null" @click="save">
        保存金额
      </el-button>
    </template>
  </el-dialog>
</template>
