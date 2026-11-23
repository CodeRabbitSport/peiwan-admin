<script setup lang="ts">
import type { OrderRecord, OrderType } from './orderTypes'

import { fieldValue, getOrderFields } from './orderFields'
import { orderLevelNames, orderLevelsKey } from './orderLevels'
import { acceptorStatus, isOrderRefunded, orderDuration, orderMoney, orderPricing, orderStatus, orderStatuses } from './orderTypes'

const props = defineProps<{ row: OrderRecord, type: OrderType, fields: string[] }>()
const levels = inject(orderLevelsKey)
const pricing = computed(() => orderPricing(props.row, props.type))
const labels = computed(
  () =>
    ({
      ...Object.fromEntries(getOrderFields(props.type).map(field => [field.key, field.label])),
      productPrice: '基础单价',
      regionUnitPrice: '区服单价',
      regionAmount: '区服加价合计',
      createTime: '创建时间',
      isRepeated: '是否复购',
      categoryId: '服务分类',
      productDuration: '服务时长',
      acceptorAmount: '接单人分配金额',
      refundAmount: isOrderRefunded(props.row) ? '已退金额' : '申请退款金额',
    }) as Record<string, string>,
)

function display(key: string) {
  if (key === 'regionUnitPrice') return pricing.value ? `${orderMoney(pricing.value.unitPrice)}/${props.type === 'companion' ? '小时' : '件'}` : '—'
  if (key === 'regionAmount') return orderMoney(pricing.value?.regionAmount)
  if (key === 'orderStatus') return orderStatuses.find(item => item.value === props.row.orderStatus)?.label || '未知状态'
  if (key === 'userPickLevel') return orderLevelNames(props.row[key], props.row, levels?.value)
  if (key === 'levelDecided') return props.row[key] === 0 ? '未接单' : orderLevelNames(props.row[key], props.row, levels?.value)
  if (key === 'productDuration' && props.row[key] != null) return `${orderDuration(props.row[key])}（${props.row[key]} 分钟）`
  if (key === 'categoryId' && props.row[key] != null) return `${props.row.categoryName || '分类'} #${props.row[key]}`
  if (key === 'isRepeated' && props.row[key] != null) return props.row[key] ? '复购用户' : '首次购买'
  return fieldValue(props.row, key, props.type)
}
</script>

<template>
  <dl class="order-facts">
    <div
      v-for="key in fields"
      :key="key"
      :class="{ wide: key.endsWith('Reason') || key === 'orderRemark' || key === 'productDesc' }"
    >
      <dt>{{ labels[key] || key }}</dt>
      <dd>
        <el-tag v-if="key === 'orderStatus'" :type="orderStatus(row).type" effect="dark">
          {{ display(key) }}
        </el-tag><el-tag v-else-if="key === 'acceptorStatus'" :type="acceptorStatus(row).type" effect="dark">
          {{ acceptorStatus(row).text }}
        </el-tag><template v-else>
          {{ display(key) }}
        </template>
      </dd>
    </div>
  </dl>
</template>

<style scoped>
.order-facts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px 28px;
  margin: 0;
  padding: 20px;
}
.order-facts dt {
  color: var(--el-text-color-secondary);
  font-size: 12px;
  line-height: 20px;
}
.order-facts dd {
  margin: 5px 0 0;
  color: var(--el-text-color-primary);
  font-size: 13px;
  line-height: 22px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.order-facts .wide {
  grid-column: 1 / -1;
}
</style>
