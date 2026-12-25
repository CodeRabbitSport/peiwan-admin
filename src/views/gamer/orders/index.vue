<script setup lang="ts">
import type { OrderType } from './orderTypes'

import type { LevelConfig } from '@/api/gamer/levelconfig'
import { LevelConfigApi } from '@/api/gamer/levelconfig'

import AccOrderList from '../accorder/index.vue'
import ServiceOrderList from '../serviceorder/index.vue'
import { orderLevelsKey } from './orderLevels'
import { orderTypes } from './orderTypes'

defineOptions({ name: 'OrderManagement' })
const route = useRoute()
const availableTypes = computed(() => {
  const configured = String(
    (route.meta.query as Record<string, unknown> | undefined)?.orderTypes || '',
  )
  return orderTypes.filter(item => configured.split(',').includes(item.value))
})
const activeType = ref<OrderType>('fighter')
const levels = ref<LevelConfig[]>([])
provide(orderLevelsKey, computed(() => levels.value))
watch(() => availableTypes.value.some(item => item.value === 'companion'), async (allowed) => {
  if (!allowed) {
    levels.value = []
    return
  }
  const items: LevelConfig[] = []
  try {
    let pageNo = 1
    let total = 0
    do {
      const data = await LevelConfigApi.getLevelConfigPage({ categoryType: 1, pageNo, pageSize: 100 })
      const batch = data.list || []
      items.push(...batch)
      total = data.total || 0
      if (!batch.length) break
      pageNo++
    } while (items.length < total)
    levels.value = items
  }
  catch { levels.value = [] }
}, { immediate: true })
watch(
  () => [route.query.type, route.meta.query],
  () => {
    const requested = String(
      route.query.type
      || (route.meta.query as Record<string, unknown> | undefined)?.initialType
      || '',
    )
    if (availableTypes.value.some(item => item.value === requested)) {
      activeType.value = requested as OrderType
    }
    else if (
      !availableTypes.value.some(item => item.value === activeType.value)
      && availableTypes.value[0]
    ) {
      activeType.value = availableTypes.value[0].value
    }
  },
  { immediate: true },
)
</script>

<template>
  <section class="order-management">
    <el-tabs v-if="availableTypes.length" v-model="activeType" class="order-type-tabs">
      <el-tab-pane v-for="item in availableTypes" :key="item.value" :name="item.value">
        <template #label>
          <span class="order-type-label"><Icon :icon="item.value === 'fighter' ? 'ep:aim' : 'ep:headset'" />{{
            item.label
          }}</span>
        </template>
      </el-tab-pane>
    </el-tabs>
    <KeepAlive v-if="availableTypes.length">
      <component
        :is="activeType === 'fighter' ? ServiceOrderList : AccOrderList"
        :key="activeType"
      />
    </KeepAlive>
    <el-empty v-else description="当前账号暂无可查看的订单类型" />
  </section>
</template>

<style scoped>
.order-type-tabs {
  margin-bottom: 14px;
  padding: 0 18px;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-light);
  border-radius: 8px;
}
.order-type-tabs :deep(.el-tabs__header) {
  margin-bottom: 0;
}
.order-type-tabs :deep(.el-tabs__nav-wrap::after) {
  display: none;
}
.order-type-tabs :deep(.el-tabs__item) {
  height: 48px;
  font-size: 14px;
  font-weight: 500;
}
.order-type-label {
  display: flex;
  align-items: center;
  gap: 8px;
}
</style>
