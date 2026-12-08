<script setup lang="ts">
import type { GiftOrder } from '@/api/gamer/giftorder'
import { GiftOrderApi } from '@/api/gamer/giftorder'
import { fenToYuan } from '@/utils'

const props = defineProps<{ order: GiftOrder | null }>()
const emit = defineEmits<{ success: [] }>()
const visible = defineModel<boolean>({ default: false })
const message = useMessage()
const reason = shallowRef('')
const submitting = shallowRef(false)
const receiverIncome = computed(() => Math.max(0, Number(props.order?.actualAmount || 0) - Number(props.order?.platformFee || 0)))
const retrying = computed(() => props.order?.refundStatus === 20)

watch(visible, (value) => {
  if (value) reason.value = props.order?.refundApplyReason || ''
})

async function submit() {
  if (!props.order || submitting.value || !reason.value.trim()) return
  submitting.value = true
  try {
    await GiftOrderApi.refundGiftOrder({ id: props.order.id, reason: reason.value.trim() })
    message.success('退款申请已提交，请关注退款状态')
    visible.value = false
    emit('success')
  }
  finally {
    submitting.value = false
  }
}
</script>

<template>
  <el-dialog
    v-model="visible"
    :title="retrying ? '重试礼物退款' : '礼物退款'"
    width="500px"
    :close-on-click-modal="false"
    :close-on-press-escape="!submitting"
    :show-close="!submitting"
    destroy-on-close
  >
    <template v-if="order">
      <el-descriptions :column="1" border class="mb-[16px]">
        <el-descriptions-item label="礼物订单">
          {{ order.orderNo }}
        </el-descriptions-item>
        <el-descriptions-item label="礼物">
          {{ order.giftName }} × {{ order.quantity }}
        </el-descriptions-item>
        <el-descriptions-item label="赠送人">
          {{ order.senderNickname || order.senderId }}
        </el-descriptions-item>
        <el-descriptions-item label="收礼人">
          {{ order.receiverNickname || order.receiverId }}
        </el-descriptions-item>
        <el-descriptions-item label="整单退款金额">
          {{ fenToYuan(order.actualAmount || 0) }}元
        </el-descriptions-item>
        <el-descriptions-item :label="Number(order.refundIncomeAmount) > 0 ? '已扣回收礼收入' : '收回收礼收入'">
          {{ fenToYuan(Number(order.refundIncomeAmount) > 0 ? order.refundIncomeAmount! : receiverIncome) }}元
        </el-descriptions-item>
        <el-descriptions-item v-if="Number(order.refundAmount) > 0" label="已退金额">
          {{ fenToYuan(order.refundAmount) }}元
        </el-descriptions-item>
      </el-descriptions>
      <el-alert
        title="支付款按原渠道退回，钱包支付部分退回赠送人余额。收礼余额不足仍可退款，差额由收礼人充值补足；退款成功后扣回本单赠送积分。"
        type="warning" :closable="false" show-icon class="mb-[16px]"
      />
      <p v-if="retrying" class="mb-[16px] text-[12px] text-[var(--el-text-color-secondary)]">
        仅重试未成功的支付部分，不会重复扣回收礼收入。
      </p>
      <el-form label-width="86px" @submit.prevent="submit">
        <el-form-item label="退款原因" required>
          <el-input
            v-model="reason" type="textarea" :rows="3" maxlength="128" show-word-limit
            placeholder="请输入退款原因" :disabled="submitting"
          />
        </el-form-item>
      </el-form>
    </template>
    <template #footer>
      <el-button :disabled="submitting" @click="visible = false">
        取消
      </el-button>
      <el-button type="danger" :disabled="!order || !reason.trim()" :loading="submitting" @click="submit">
        {{ retrying ? '确认重试退款' : '确认全额退款' }}
      </el-button>
    </template>
  </el-dialog>
</template>
