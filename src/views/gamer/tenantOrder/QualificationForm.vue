<script setup lang="ts">
import type { ConfigOptions, QualificationRule } from '@/api/gamer/tenantOrder'
import { getConfigOptions, saveRules } from '@/api/gamer/tenantOrder'

const props = defineProps<{ tenantId?: number, relatedTenantId: number, rule?: QualificationRule }>()
const emit = defineEmits<{ saved: [] }>()
const message = useMessage()
const loading = shallowRef(true)
const failed = shallowRef(false)
const saving = shallowRef(false)
const own = ref<ConfigOptions>({ categories: [], levels: [] })
const peer = ref<ConfigOptions>({ categories: [], levels: [] })
const form = reactive({
  categoryIds: props.rule ? [props.rule.categoryId] : [] as number[],
  relatedCategoryIds: props.rule ? [props.rule.relatedCategoryId] : [] as number[],
  status: props.rule?.status ?? 0,
})
const regions = ref<{ source: string, home: string }[]>(Object.entries(props.rule?.regionMappings || {}).map(([source, home]) => ({ source, home })))
const regionNames = (value?: string) => value?.split(',').map(s => s.trim()).filter(Boolean) || []
function levelsFor(options: ConfigOptions, categories: number[]) {
  return options.levels.filter(l => !l.categoryId || categories.includes(l.categoryId))
}
function availableRegions(options: ConfigOptions, categories: number[]) {
  return [...new Set([
    ...options.categories.filter(c => categories.includes(c.id)).flatMap(c => regionNames(c.regions)),
    ...levelsFor(options, categories).flatMap(l => regionNames(l.regions)),
  ])]
}
const matchedGames = computed(() => own.value.categories.filter(c => form.categoryIds.includes(c.id)).flatMap(category =>
  peer.value.categories.filter(other => form.relatedCategoryIds.includes(other.id)
    && category.name.trim().toLowerCase() === other.name.trim().toLowerCase()
    && (category.gameType == null || other.gameType == null || category.gameType === other.gameType))
    .map(other => ({ source: category.id, peer: other.id })),
))
const ownRegions = computed(() => availableRegions(own.value, form.categoryIds))
const peerRegions = computed(() => availableRegions(peer.value, form.relatedCategoryIds))
function changeOwnGame() {
  regions.value = regions.value.filter(r => ownRegions.value.includes(r.source))
}
function changePeerGame() {
  regions.value = regions.value.filter(r => peerRegions.value.includes(r.home))
}
onMounted(async () => {
  try {
    const [a, b] = await Promise.all([getConfigOptions(props.tenantId), getConfigOptions(props.tenantId, props.relatedTenantId)])
    own.value = a
    peer.value = b
  }
  catch { failed.value = true }
  finally { loading.value = false }
})
async function submit() {
  if (!form.categoryIds.length || !form.relatedCategoryIds.length) {
    message.warning('请选择双方的游戏分类，均可多选')
    return
  }
  if (!matchedGames.value.length) {
    message.warning('双方没有选中同名游戏分类，请核对分类名称及端游/手游类型')
    return
  }
  if (regions.value.some(r => !r.source || !r.home) || new Set(regions.value.map(r => r.source)).size !== regions.value.length) {
    message.warning('请选择完整区服对应，本站区服不能重复')
    return
  }
  saving.value = true
  try {
    await saveRules({
      ...form,
      id: props.rule?.id,
      tenantId: props.tenantId,
      relatedTenantId: props.relatedTenantId,
      regionMappings: Object.fromEntries(regions.value.map(r => [r.source, r.home])),
    })
    message.success('游戏分类关联已保存')
    emit('saved')
  }
  finally { saving.value = false }
}
</script>

<template>
  <div v-loading="loading">
    <el-alert v-if="failed" title="配置加载失败，请关闭后重试" type="error" :closable="false" />
    <el-alert title="只关联双方选中的同名游戏分类，不比较等级；分类区分端游/手游。打手仍需有本站已审核的游戏身份，并遵守区服、保证金及限单规则。" type="info" :closable="false" class="mb-4" />
    <el-form label-width="130px">
      <el-form-item label="本站订单游戏" required>
        <el-select v-model="form.categoryIds" multiple filterable collapse-tags collapse-tags-tooltip :max-collapse-tags="2" class="w-full" placeholder="选择本站订单游戏（可多选）" @change="changeOwnGame">
          <el-option v-for="c in own.categories" :key="c.id" :label="c.name" :value="c.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="对方打手游戏" required>
        <el-select v-model="form.relatedCategoryIds" multiple filterable collapse-tags collapse-tags-tooltip :max-collapse-tags="2" class="w-full" placeholder="选择对方打手游戏（可多选）" @change="changePeerGame">
          <el-option v-for="c in peer.categories" :key="c.id" :label="c.name" :value="c.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="匹配分类">
        双方选中的同名游戏分类共 {{ matchedGames.length }} 组，未匹配的分类不会关联。
      </el-form-item>
      <el-form-item label="状态">
        <el-switch v-model="form.status" :active-value="0" :inactive-value="1" active-text="启用" inactive-text="停用" />
      </el-form-item>
      <el-divider>区服对应（同名区服可留空）</el-divider>
      <div v-for="(row, i) in regions" :key="i" class="mb-3 flex items-center gap-2">
        <el-select v-model="row.source" filterable placeholder="本站订单区服" class="flex-1">
          <el-option v-for="region in ownRegions" :key="region" :label="region" :value="region" />
        </el-select>
        <span>→</span>
        <el-select v-model="row.home" filterable placeholder="对方打手区服" class="flex-1">
          <el-option v-for="region in peerRegions" :key="region" :label="region" :value="region" />
        </el-select>
        <el-button @click="regions.splice(i, 1)">
          移除
        </el-button>
      </div>
      <el-button :disabled="!form.categoryIds.length || !form.relatedCategoryIds.length" @click="regions.push({ source: '', home: '' })">
        添加区服对应
      </el-button>
    </el-form>
    <div class="mt-5 text-right">
      <el-button type="primary" :disabled="loading || failed" :loading="saving" @click="submit">
        保存游戏关联
      </el-button>
    </div>
  </div>
</template>
