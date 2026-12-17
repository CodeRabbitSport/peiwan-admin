<script setup lang="ts">
import type { OrderAction, OrderRecord, OrderType } from './orderTypes'

import { useResizeObserver } from '@vueuse/core'

import { hasPermission } from '@/directives/permission/hasPermi'
import { getTenantId } from '@/utils/auth'

import OrderOperationRecords from './OrderOperationRecords.vue'
import { isOrderCompensationEditable } from './orderTypes'

const props = defineProps<{
  type: OrderType
  row: OrderRecord
  inline?: boolean
  primaryOnly?: boolean
  only?: OrderAction[]
}>()
const emit = defineEmits<{ action: [action: OrderAction, row: OrderRecord] }>()
const homeTenantId = Number(getTenantId())
const actions = computed(() => {
  const row = props.row
  const prefix = props.type === 'fighter' ? 'gamer:service-order:' : 'gamer:acc-order:'
  const canManage = row.canManageOrder !== false
  const hasAcceptors = !!row.acceptorList?.length
  const canChat = Boolean(hasAcceptors
    && (!row.relatedOrder
      || (row.acceptorList?.some(item => item.acceptorTenantId === homeTenantId)
        && hasPermission(['gamer:order-conversation:query']))))
  const definitions: { key: OrderAction, label: string, show: boolean, disabled?: boolean }[] = [
    {
      key: 'edit',
      label: '编辑订单',
      show: canManage && !row.payTime && hasPermission([`${prefix}update`]),
    },
    {
      key: 'remark',
      label: '修改订单备注',
      show: canManage && hasPermission([`${prefix}update`]),
    },
    {
      key: 'assign',
      label: '指定接单人',
      show:
        canManage
        && !hasAcceptors
        && hasPermission([prefix + (props.type === 'companion' ? 'accept' : 'update')]),
    },
    {
      key: 'transfer',
      label: '转单',
      show: canManage && hasPermission([`${prefix}transfer-order`]),
      disabled: ![1, 6].includes(row.orderStatus!),
    },
    { key: 'chat', label: '查看聊天记录', show: canChat },
    {
      key: 'sms',
      label: '发送短信',
      show: canManage && hasPermission(['system:sms-template:send-sms']),
    },
    {
      key: 'complete',
      label: '完成订单',
      show:
        canManage
        && row.orderStatus === 1
        && row.payStatus === 1
        && hasAcceptors
        && hasPermission([`${prefix}audit-complete`]),
    },
    {
      key: 'rejectComplete',
      label: '驳回结单',
      show:
        canManage
        && row.orderStatus === 1
        && row.payStatus === 1
        && hasAcceptors
        && Boolean(row.completeTime || row.completeVoucher)
        && !row.confirmTime
        && hasPermission([`${prefix}audit-complete`]),
    },
    {
      key: 'compensation',
      label: '修改炸单金额',
      show: isOrderCompensationEditable(row, props.type) && hasPermission([`${prefix}update`]),
    },
    {
      key: 'review',
      label: '退款审核',
      show: canManage && row.orderStatus === 4 && hasPermission([`${prefix}audit-refund`]),
    },
    {
      key: 'refund',
      label: '立即退款',
      show:
        canManage
        && row.payStatus === 1
        && [1, 2].includes(row.orderStatus ?? -1)
        && hasPermission([`${prefix}refund`]),
    },
    {
      key: 'cancel',
      label: '取消接单',
      show:
        canManage
        && row.orderStatus === 1
        && row.payStatus === 1
        && hasAcceptors
        && hasPermission([`${prefix}cancel-accept`]),
    },
    { key: 'voucher', label: '查看结单证明', show: true },
    {
      key: 'delete',
      label: '删除订单',
      show:
        canManage
        && props.type === 'fighter'
        && row.orderStatus === 3
        && hasPermission([`${prefix}delete`]),
    },
  ]
  const available = definitions.filter(item => item.show && (!props.only || props.only.includes(item.key)))
  if (!props.primaryOnly) return available
  const primary
    = available.find(item => item.key === 'review')
      || available.find(item => item.key === 'complete')
      || available.find(item => item.key === 'edit')
  return primary ? [primary] : []
})

const menuVisible = shallowRef(false)
const recordView = shallowRef<'acceptance' | 'logs' | 'lottery' | 'discounts'>()
const triggerRef = ref()
const popoverRef = ref()
const menuRef = ref()
useResizeObserver(menuRef, () => {
  if (menuVisible.value) popoverRef.value?.popperRef?.popperInstanceRef?.update()
})
const menuGroups = computed(() => {
  const available = actions.value
  const children = (keys: OrderAction[]) => keys.flatMap((key) => {
    const item = available.find(action => action.key === key)
    return item ? [item] : []
  })
  return {
    refund: children(['review', 'refund']),
    status: children(['edit', 'assign', 'transfer', 'complete', 'rejectComplete', 'compensation', 'cancel', 'delete']),
    notification: children(['sms']),
  }
})
const recordRestrictions = computed(() => {
  const sourceOnly = props.row.canManageOrder === false
  return {
    acceptance: sourceOnly ? '请前往来源站查看' : props.type !== 'fighter' ? '陪玩订单暂无独立接单日志' : !hasPermission(['gamer:service-order-acceptor:query']) ? '暂无查看权限' : '',
    logs: sourceOnly ? '请前往来源站查看' : !hasPermission(['gamer:order-op-history:query']) ? '暂无查看权限' : '',
    lottery: sourceOnly ? '请前往来源站查看' : '',
    discounts: sourceOnly ? '请前往来源站查看' : !hasPermission(['gamer:user-coupon-usage:query']) ? '暂无查看权限' : '',
  }
})
const canChat = computed(() => actions.value.some(item => item.key === 'chat'))
function selectMenu(key: string) {
  if (key in recordRestrictions.value) {
    const view = key as keyof typeof recordRestrictions.value
    if (recordRestrictions.value[view]) return
    recordView.value = view
  }
  else {
    // 每次执行前重新核对当前订单，轮询更新状态后旧菜单也不能绕过限制。
    const item = actions.value.find(item => item.key === key)
    if (!item || item.disabled) return
    emit('action', item.key, props.row)
  }
  menuVisible.value = false
}
function closeMenu() {
  menuVisible.value = false
  triggerRef.value?.$el?.focus()
}
function closeRecords() {
  recordView.value = undefined
  nextTick(() => triggerRef.value?.$el?.focus())
}
onDeactivated(() => {
  menuVisible.value = false
  recordView.value = undefined
})
</script>

<template>
  <div v-if="inline || primaryOnly" class="order-actions">
    <el-button
      v-for="item in actions"
      :key="item.key"
      :disabled="item.disabled"
      :type="primaryOnly ? 'primary' : undefined"
      size="small"
      @click="emit('action', item.key, row)"
    >
      {{ item.label }}
    </el-button>
  </div>
  <template v-else>
    <el-popover ref="popoverRef" v-model:visible="menuVisible" trigger="click" placement="bottom-end" :width="270" :show-arrow="false" :popper-options="{ modifiers: [{ name: 'preventOverflow', options: { altAxis: true, padding: 12 } }] }">
      <template #reference>
        <el-button ref="triggerRef" link type="primary" :aria-label="`订单 ${row.id} 订单操作`" aria-haspopup="menu" :aria-expanded="menuVisible">
          订单操作<Icon icon="ep:arrow-down" class="menu-chevron" />
        </el-button>
      </template>
      <el-menu ref="menuRef" class="operation-menu" aria-label="订单操作菜单" :unique-opened="true" @select="selectMenu" @keydown.esc.stop.prevent="closeMenu">
        <el-sub-menu index="refund-group" :disabled="!menuGroups.refund.length" :title="!menuGroups.refund.length ? '当前订单暂无可用退款操作' : undefined">
          <template #title>
            订单退款
          </template>
          <el-menu-item v-for="item in menuGroups.refund" :key="item.key" :index="item.key" :disabled="item.disabled">
            {{ item.label }}
          </el-menu-item>
        </el-sub-menu>
        <el-sub-menu index="status-group" :disabled="!menuGroups.status.length" :title="!menuGroups.status.length ? '当前订单暂无可用状态操作' : undefined">
          <template #title>
            操作订单状态
          </template>
          <el-menu-item v-for="item in menuGroups.status" :key="item.key" :index="item.key" :disabled="item.disabled" :aria-disabled="item.disabled" :class="{ 'danger-action': item.key === 'delete' }">
            {{ item.label }}
          </el-menu-item>
        </el-sub-menu>
        <el-menu-item index="voucher">
          {{ type === 'fighter' ? '查看打手结单证明材料' : '查看陪玩结单证明材料' }}
        </el-menu-item>
        <el-menu-item v-if="type === 'fighter'" index="acceptance" :disabled="!!recordRestrictions.acceptance" :aria-disabled="!!recordRestrictions.acceptance" :title="recordRestrictions.acceptance">
          查看订单接单日志列表
        </el-menu-item>
        <el-menu-item index="logs" :disabled="!!recordRestrictions.logs" :aria-disabled="!!recordRestrictions.logs" :title="recordRestrictions.logs">
          查看订单操作日志列表
        </el-menu-item>
        <el-menu-item index="lottery" :disabled="!!recordRestrictions.lottery" :aria-disabled="!!recordRestrictions.lottery" :title="recordRestrictions.lottery">
          查看商品抽奖列表
        </el-menu-item>
        <el-menu-item index="discounts" :disabled="!!recordRestrictions.discounts" :aria-disabled="!!recordRestrictions.discounts" :title="recordRestrictions.discounts">
          查看优惠抵扣记录列表
        </el-menu-item>
        <el-sub-menu index="notification-group" :disabled="!menuGroups.notification.length" :title="!menuGroups.notification.length ? '当前订单暂无可用通知操作' : undefined">
          <template #title>
            订单通知发送
          </template>
          <el-menu-item v-for="item in menuGroups.notification" :key="item.key" :index="item.key">
            {{ item.label }}
          </el-menu-item>
        </el-sub-menu>
        <el-menu-item index="chat" :disabled="!canChat" :aria-disabled="!canChat" :title="!canChat ? '暂无可查看的订单会话' : undefined">
          查看聊天记录
        </el-menu-item>
        <el-menu-item v-if="actions.some(item => item.key === 'remark')" index="remark">
          修改订单备注
        </el-menu-item>
      </el-menu>
    </el-popover>
    <OrderOperationRecords v-if="recordView" :type="type" :row="row" :view="recordView" @closed="closeRecords" />
  </template>
</template>

<style scoped>
.order-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.order-actions .el-button {
  margin: 0;
}

.menu-chevron {
  margin-left: 4px;
  font-size: 12px;
}
.operation-menu {
  border-right: 0;
  max-height: min(660px, 75vh);
  overflow-y: auto;
  --el-menu-item-height: 36px;
  --el-menu-sub-item-height: 34px;
  --el-menu-base-level-padding: 10px;
}
.operation-menu :deep(.el-sub-menu__title) {
  height: 36px;
  line-height: 36px;
}
.operation-menu :deep(.el-menu-item) {
  white-space: nowrap;
}
.danger-action {
  color: var(--el-color-danger);
}
</style>
