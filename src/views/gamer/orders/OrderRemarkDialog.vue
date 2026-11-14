<script setup lang="ts">
import type { OrderRecord, OrderType } from './orderTypes'

import { AccOrderApi } from '@/api/gamer/accorder'
import { ServiceOrderApi } from '@/api/gamer/serviceorder'
import { hasPermission } from '@/directives/permission/hasPermi'

const props = defineProps<{ type: OrderType }>()
const emit = defineEmits<{ success: [] }>()
const message = useMessage()
const visible = ref(false)
const saving = ref(false)
const order = ref<OrderRecord>()
const remark = ref('')
const original = ref('')

function open(row: OrderRecord) {
  const permission = props.type === 'companion' ? 'gamer:acc-order:update' : 'gamer:service-order:update'
  if (saving.value || row.canManageOrder === false || !hasPermission([permission])) return
  order.value = { ...row }
  original.value = row.orderRemark || ''
  remark.value = original.value
  visible.value = true
}
function beforeClose(done: () => void) {
  if (!saving.value) done()
}
async function save() {
  if (saving.value || !order.value || remark.value.length > 100) return
  if (remark.value === original.value) {
    visible.value = false
    return
  }
  saving.value = true
  try {
    const data = { id: order.value.id, orderRemark: remark.value }
    if (props.type === 'companion') await AccOrderApi.updateOrderRemark(data)
    else await ServiceOrderApi.updateOrderRemark(data)
    visible.value = false
    message.success('订单备注已保存')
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
  <el-dialog v-model="visible" title="修改订单备注" width="min(520px, 92vw)" append-to-body destroy-on-close :before-close="beforeClose" :close-on-click-modal="false">
    <p>订单号：{{ order?.orderNo || order?.id }}</p>
    <el-input v-model="remark" type="textarea" :rows="5" maxlength="100" show-word-limit aria-label="订单备注" placeholder="请输入订单备注，清空后保存可删除原备注" :disabled="saving" />
    <template #footer>
      <el-button :disabled="saving" @click="visible = false">
        取消
      </el-button>
      <el-button type="primary" :loading="saving" :disabled="remark.length > 100" @click="save">
        保存备注
      </el-button>
    </template>
  </el-dialog>
</template>
