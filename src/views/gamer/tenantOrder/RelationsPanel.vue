<script setup lang="ts">
import type { ConfigOptions, LinkedTenant, QualificationRule } from '@/api/gamer/tenantOrder'
import { deleteRules, getConfigOptions, getLinkedTenants, getRules, saveLinkedTenants } from '@/api/gamer/tenantOrder'
import { hasPermission } from '@/directives/permission/hasPermi'

import QualificationForm from './QualificationForm.vue'

const props = defineProps<{ tenantId?: number }>()
const message = useMessage()
const loading = shallowRef(false)
const saving = shallowRef(false)
const deleting = shallowRef(false)
const tenants = ref<LinkedTenant[]>([])
const selected = ref<number[]>([])
const rules = ref<QualificationRule[]>([])
const options = ref<ConfigOptions>({ categories: [], levels: [] })
const categoryName = (id: number) => options.value.categories.find(c => c.id === id)?.name || '游戏已移除'
const peerId = shallowRef<number>()
const formVisible = shallowRef(false)
const editingRule = ref<QualificationRule>()
const selectedTenantIds = ref<number[]>([])
const selectedRuleIds = ref<number[]>([])
const detailTenantId = shallowRef<number>()
const detailVisible = shallowRef(false)
const canManage = computed(() => hasPermission(['gamer:tenant-order-relation:update']))
const declared = computed(() => tenants.value.filter(t => t.selected))
interface RuleGroup { relatedTenantId: number, rules: QualificationRule[], ownGames: string, peerGames: string, enabledCount: number }
const uniqueNames = (values: string[]) => [...new Set(values)].join('、')
const ruleGroups = computed<RuleGroup[]>(() => {
  const groups = new Map<number, QualificationRule[]>()
  for (const rule of rules.value) {
    if (!groups.has(rule.relatedTenantId)) groups.set(rule.relatedTenantId, [])
    groups.get(rule.relatedTenantId)!.push(rule)
  }
  return [...groups].map(([relatedTenantId, items]) => ({
    relatedTenantId,
    rules: items,
    ownGames: uniqueNames(items.map(rule => rule.categoryName || categoryName(rule.categoryId))),
    peerGames: uniqueNames(items.map(rule => rule.relatedCategoryName || '游戏已移除')),
    enabledCount: items.filter(rule => rule.status === 0).length,
  }))
})
const detailRules = computed(() => rules.value.filter(rule => rule.relatedTenantId === detailTenantId.value))
const selectedGroups = computed(() => ruleGroups.value.filter(group => selectedTenantIds.value.includes(group.relatedTenantId)))
const stateNames = { ACTIVE: '双方已关联', PENDING: '等待对方关联', INCOMING: '对方已关联本站', DISABLED: '停用或已到期', NONE: '未关联' }
let loadId = 0
async function load() {
  const id = ++loadId
  loading.value = true
  selectedTenantIds.value = []
  selectedRuleIds.value = []
  try {
    const [items, mappings, config] = await Promise.all([getLinkedTenants(props.tenantId), getRules(props.tenantId), getConfigOptions(props.tenantId)])
    if (id !== loadId) return
    tenants.value = items
    selected.value = items.filter(t => t.selected).map(t => t.id)
    rules.value = mappings
    options.value = config
  }
  finally { if (id === loadId) loading.value = false }
}
watch(() => props.tenantId, () => {
  detailVisible.value = false
  formVisible.value = false
  load()
}, { immediate: true })
async function save() {
  await message.confirm('只保存当前租户的选择，对方需自行关联本站才生效。取消关联会立即停止新接单，已接订单继续履约。')
  saving.value = true
  try {
    await saveLinkedTenants(selected.value, props.tenantId)
    message.success('关联选择已保存')
    await load()
  }
  finally { saving.value = false }
}
function openRule(rule?: QualificationRule) {
  if (!peerId.value && !rule) {
    message.warning('请先选择已关联的租户')
    return
  }
  editingRule.value = rule
  if (rule) peerId.value = rule.relatedTenantId
  formVisible.value = true
}
function openDetails(group: RuleGroup) {
  detailTenantId.value = group.relatedTenantId
  selectedRuleIds.value = []
  detailVisible.value = true
}
async function removeMappings(ids: number[], content: string) {
  if (!ids.length || deleting.value) return
  const tenantId = props.tenantId
  deleting.value = true
  try {
    await message.delConfirm(content)
    if (tenantId !== props.tenantId) return
    await deleteRules(ids, tenantId)
    message.success('游戏关联已删除')
    await load()
    if (!detailRules.value.length) detailVisible.value = false
  }
  catch { }
  finally { deleting.value = false }
}
function removeGroups(groups: RuleGroup[]) {
  const ids = groups.flatMap(group => group.rules.map(rule => rule.id!))
  return removeMappings(ids, `确认删除选中 ${groups.length} 个租户的全部游戏关联（共 ${ids.length} 条）？`)
}
function selectGroups(rows: RuleGroup[]) {
  selectedTenantIds.value = rows.map(row => row.relatedTenantId)
}
function selectRules(rows: QualificationRule[]) {
  selectedRuleIds.value = rows.map(row => row.id!)
}
const tenantName = (id: number) => tenants.value.find(t => t.id === id)?.name || `租户 ${id}`
const regionSummary = (rule: QualificationRule) => Object.entries(rule.regionMappings || {}).map(([source, home]) => `${source} → ${home}`).join('、') || '同名区服'
</script>

<template>
  <div v-loading="loading">
    <el-alert title="只有双方分别选择对方，关联订单才生效。打手在原租户登录、收款和提现；利润归订单来源租户。" type="info" :closable="false" class="mb-4" />
    <el-select v-model="selected" multiple filterable placeholder="选择关联租户" class="mb-4 w-full">
      <el-option v-for="t in tenants" :key="t.id" :label="`${t.name}（${t.id}）`" :value="t.id" :disabled="t.relationState === 'DISABLED'" />
    </el-select>
    <el-button v-hasPermi="['gamer:tenant-order-relation:update']" type="primary" :loading="saving" @click="save">
      保存本站关联选择
    </el-button>
    <el-table :data="tenants.filter(t => t.selected || t.reciprocal)" class="mt-4">
      <el-table-column label="租户" min-width="170">
        <template #default="{ row }">
          {{ row.name }}（{{ row.id }}）
        </template>
      </el-table-column>
      <el-table-column label="本站已选择" width="110">
        <template #default="{ row }">
          {{ row.selected ? '是' : '否' }}
        </template>
      </el-table-column>
      <el-table-column label="对方已选择" width="110">
        <template #default="{ row }">
          {{ row.reciprocal ? '是' : '否' }}
        </template>
      </el-table-column>
      <el-table-column label="关联状态" min-width="160">
        <template #default="{ row }">
          <el-tag :type="row.effective ? 'success' : 'info'">
            {{ stateNames[row.relationState] }}
          </el-tag>
        </template>
      </el-table-column>
    </el-table>
    <el-divider>本站订单认可的对方游戏分类</el-divider>
    <div class="mb-4 flex gap-3">
      <el-select v-model="peerId" placeholder="选择已保存的关联租户">
        <el-option v-for="t in declared" :key="t.id" :label="t.name" :value="t.id" />
      </el-select>
      <el-button v-hasPermi="['gamer:tenant-order-relation:update']" type="primary" @click="openRule()">
        新增游戏关联
      </el-button>
      <el-button v-if="canManage" type="danger" plain :disabled="!selectedTenantIds.length || loading" :loading="deleting" @click="removeGroups(selectedGroups)">
        批量删除{{ selectedTenantIds.length ? `（${selectedTenantIds.length} 个租户）` : '' }}
      </el-button>
    </div>
    <el-table :data="ruleGroups" row-key="relatedTenantId" @selection-change="selectGroups">
      <el-table-column v-if="canManage" type="selection" width="55" />
      <el-table-column label="对方租户" min-width="170">
        <template #default="{ row }">
          {{ tenantName(row.relatedTenantId) }}
        </template>
      </el-table-column>
      <el-table-column prop="ownGames" label="本站游戏" min-width="160" />
      <el-table-column prop="peerGames" label="对方游戏" min-width="160" />
      <el-table-column label="对应数量" width="100">
        <template #default="{ row }">
          {{ row.rules.length }} 条
        </template>
      </el-table-column>
      <el-table-column label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="!row.enabledCount ? 'info' : row.enabledCount === row.rules.length ? 'success' : 'warning'">
            {{ !row.enabledCount ? '停用' : row.enabledCount === row.rules.length ? '启用' : '部分启用' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="140" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openDetails(row)">
            详情
          </el-button>
          <el-button v-if="canManage" link type="danger" :disabled="deleting" @click="removeGroups([row])">
            删除
          </el-button>
        </template>
      </el-table-column>
    </el-table>
    <Dialog v-model="detailVisible" :title="`${detailTenantId ? tenantName(detailTenantId) : ''} · 游戏分类关联详情`" width="1100px">
      <el-button v-if="canManage" class="mb-4" type="danger" plain :disabled="!selectedRuleIds.length || loading" :loading="deleting" @click="removeMappings(selectedRuleIds, `确认删除选中的 ${selectedRuleIds.length} 条游戏关联？`)">
        删除选中关联{{ selectedRuleIds.length ? `（${selectedRuleIds.length} 条）` : '' }}
      </el-button>
      <el-table v-loading="loading" :data="detailRules" row-key="id" @selection-change="selectRules">
        <el-table-column v-if="canManage" type="selection" width="55" />
        <el-table-column prop="categoryName" label="本站游戏" min-width="150" />
        <el-table-column prop="relatedCategoryName" label="对方游戏" min-width="150" />
        <el-table-column label="区服对应（本站 → 对方）" min-width="190">
          <template #default="{ row }">
            {{ regionSummary(row) }}
          </template>
        </el-table-column>
        <el-table-column label="状态" width="80">
          <template #default="{ row }">
            {{ row.status === 0 ? '启用' : '停用' }}
          </template>
        </el-table-column>
        <el-table-column v-if="canManage" label="操作" width="135" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openRule(row)">
              编辑
            </el-button>
            <el-button link type="danger" :disabled="deleting" @click="removeMappings([row.id], '确认删除这条游戏关联？')">
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </Dialog>
    <Dialog v-model="formVisible" title="设置游戏分类关联" width="720px">
      <QualificationForm v-if="formVisible && peerId" :key="`${peerId}-${editingRule?.id || 'new'}`" :tenant-id="tenantId" :related-tenant-id="peerId" :rule="editingRule" @saved="formVisible = false; load()" />
    </Dialog>
  </div>
</template>
