<script setup lang="ts">
import type { StaticsOrderCountRespVO } from '@/api/gamer/statics'

const props = defineProps<{ rows: StaticsOrderCountRespVO[], loading: boolean }>()
const gamePlatform = ref('all')
const terminals = [
  { terminal: 10, label: '小程序' },
  { terminal: 11, label: '公众号' },
  // { terminal: 31, label: 'App' },
]
const tableRows = computed(() => {
  const rows = props.rows
    .filter(row => gamePlatform.value === 'all' || row.gamePlatform === gamePlatform.value)
    .map(row => ({ ...row, terminal: row.terminal === 10 || row.terminal === 31 ? row.terminal : 11 }))
  const counts = terminals.map(item => ({
    label: item.label,
    orderCount: rows.filter(row => row.terminal === item.terminal).reduce((sum, row) => sum + row.orderCount, 0),
    refundCount: rows.filter(row => row.terminal === item.terminal).reduce((sum, row) => sum + row.refundCount, 0),
  }))
  return [
    {
      label: '总计',
      orderCount: rows.reduce((sum, row) => sum + row.orderCount, 0),
      refundCount: rows.reduce((sum, row) => sum + row.refundCount, 0),
    },
    ...counts,
  ]
})
</script>

<template>
  <el-card v-loading="props.loading" shadow="never" class="mb-4">
    <template #header>
      <div class="flex flex-wrap items-center justify-between gap-3">
        <span>订单来源统计</span>
        <el-radio-group v-model="gamePlatform" size="small">
          <el-radio-button value="all">
            全部
          </el-radio-button>
          <el-radio-button value="mobile">
            手机端
          </el-radio-button>
          <el-radio-button value="computer">
            电脑端
          </el-radio-button>
          <el-radio-button value="other">
            未分类
          </el-radio-button>
        </el-radio-group>
      </div>
    </template>
    <el-table :data="tableRows" border>
      <el-table-column prop="label" label="下单来源" min-width="85" />
      <el-table-column prop="orderCount" label="订单笔数" min-width="100" align="right" />
      <el-table-column prop="refundCount" label="退款笔数" min-width="100" align="right" />
    </el-table>
    <p class="mb-0 mt-3 text-sm text-gray-500">
      按下单时间统计，订单笔数含退款中和已退款订单，退款笔数只计退款成功的订单。
      手游和端游优先按游戏分类区分。服务号、H5 和未标明来源的订单合并计入公众号。
    </p>
  </el-card>
</template>
