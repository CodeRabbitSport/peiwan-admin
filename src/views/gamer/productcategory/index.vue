<script setup lang="ts">
import type { ProductCategory } from '@/api/gamer/productcategory'
import { ProductCategoryApi } from '@/api/gamer/productcategory'
import { isEmpty } from '@/utils/is'

import ProductCategoryForm from './ProductCategoryForm.vue'
import ProductTypeDialog from './ProductTypeDialog.vue'

/** 游戏管理（产品分类 3 列配置卡片 + 表格双视图） */
defineOptions({ name: 'ProductCategory' })

const router = useRouter()
const message = useMessage()
const { t } = useI18n()

const viewMode = shallowRef<'card' | 'table'>('card')
const loading = shallowRef(true)
const list = ref<ProductCategory[]>([])
const total = shallowRef(0)
const queryParams = reactive({
  pageNo: 1,
  pageSize: 12,
  categoryName: undefined as string | undefined,
  isShow: undefined as boolean | undefined,
  gameType: undefined as number | undefined,
})
const queryFormRef = ref()

function parseRegions(raw?: string): string[] {
  if (!raw) return []
  return String(raw)
    .split(/[@,，]/)
    .map(item => item.trim())
    .filter(Boolean)
}

async function getList() {
  loading.value = true
  try {
    const data = await ProductCategoryApi.getProductCategoryPage(queryParams)
    list.value = data.list || []
    total.value = data.total || 0
  }
  finally {
    loading.value = false
  }
}

function handleQuery() {
  queryParams.pageNo = 1
  getList()
}

function resetQuery() {
  queryFormRef.value?.resetFields()
  handleQuery()
}

const formRef = ref()
function openForm(type: string, id?: number) {
  formRef.value.open(type, id)
}

const productTypeDialogRef = ref()
function openProductTypeDialog(categoryId: number, categoryName: string) {
  productTypeDialogRef.value.open(categoryId, categoryName)
}

function goProducts(categoryId: number) {
  router.push({ path: '/tenant-goods/products', query: { categoryId: String(categoryId) } })
}

function goLevels(categoryId: number) {
  router.push({ path: '/tenant-goods/levels', query: { categoryId: String(categoryId) } })
}

async function handleDelete(id: number) {
  try {
    await message.delConfirm()
    await ProductCategoryApi.deleteProductCategory(id)
    message.success(t('common.delSuccess'))
    await getList()
  }
  catch {}
}

const checkedIds = ref<number[]>([])
function handleRowCheckboxChange(records: ProductCategory[]) {
  checkedIds.value = records.map(item => item.id)
}

async function handleDeleteBatch() {
  try {
    await message.delConfirm()
    await ProductCategoryApi.deleteProductCategoryList(checkedIds.value)
    checkedIds.value = []
    message.success(t('common.delSuccess'))
    await getList()
  }
  catch {}
}

onMounted(() => {
  getList()
})
</script>

<template>
  <ContentWrap>
    <div class="flex flex-wrap items-center justify-between gap-3">
      <el-form
        ref="queryFormRef"
        class="-mb-[15px]"
        :model="queryParams"
        :inline="true"
        label-width="70px"
        @submit.prevent="handleQuery"
      >
        <el-form-item label="游戏名称" prop="categoryName">
          <el-input
            v-model="queryParams.categoryName"
            placeholder="请输入游戏分类名称"
            clearable
            class="!w-[220px]"
            @keyup.enter="handleQuery"
          />
        </el-form-item>
        <el-form-item label="游戏终端" prop="gameType">
          <el-select v-model="queryParams.gameType" placeholder="全部终端" clearable class="!w-[140px]" @change="handleQuery">
            <el-option label="端游" :value="1" />
            <el-option label="手游" :value="2" />
          </el-select>
        </el-form-item>
        <el-form-item label="展示状态" prop="isShow">
          <el-select v-model="queryParams.isShow" placeholder="全部状态" clearable class="!w-[140px]" @change="handleQuery">
            <el-option label="显示中" :value="true" />
            <el-option label="已隐藏" :value="false" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="handleQuery">
            <Icon icon="ep:search" class="mr-[4px]" /> 搜索
          </el-button>
          <el-button @click="resetQuery">
            <Icon icon="ep:refresh" class="mr-[4px]" /> 重置
          </el-button>
          <el-button
            v-hasPermi="['gamer:product-category:create']"
            type="primary"
            plain
            @click="openForm('create')"
          >
            <Icon icon="ep:plus" class="mr-[4px]" /> 新增游戏
          </el-button>
          <el-button
            v-if="viewMode === 'table' && !isEmpty(checkedIds)"
            v-hasPermi="['gamer:product-category:delete']"
            type="danger"
            plain
            @click="handleDeleteBatch"
          >
            <Icon icon="ep:delete" class="mr-[4px]" /> 批量删除
          </el-button>
        </el-form-item>
      </el-form>

      <el-radio-group v-model="viewMode" size="small">
        <el-radio-button value="card">
          <Icon icon="ep:menu" class="mr-1" />3列卡片
        </el-radio-button>
        <el-radio-button value="table">
          <Icon icon="ep:grid" class="mr-1" />表格视图
        </el-radio-button>
      </el-radio-group>
    </div>
  </ContentWrap>

  <ContentWrap>
    <!-- 3 列游戏配置卡片网格 -->
    <div v-if="viewMode === 'card'" v-loading="loading">
      <el-empty v-if="!list.length" description="暂无匹配的游戏分类" :image-size="80" />
      <el-row v-else :gutter="14">
        <el-col
          v-for="item in list"
          :key="item.id"
          :xs="24"
          :md="12"
          :xl="8"
          class="mb-3.5"
        >
          <el-card shadow="hover" class="game-config-card">
            <div class="flex items-start gap-3">
              <el-image
                v-if="item.categoryIcon"
                :src="item.categoryIcon"
                :preview-src-list="[item.categoryIcon]"
                fit="cover"
                preview-teleported
                class="h-[54px] w-[54px] flex-shrink-0 border border-[#e6ebf2] rounded-[10px]"
              />
              <div
                v-else
                class="h-[54px] w-[54px] flex flex-shrink-0 items-center justify-center rounded-[10px] bg-[#f8fafc] text-gray-400"
              >
                <Icon icon="ep:picture" :size="22" />
              </div>

              <div class="min-w-0 flex-1">
                <div class="flex items-center justify-between gap-2">
                  <span class="truncate text-[15px] text-[#1f2937] font-semibold">
                    {{ item.categoryName }}
                  </span>
                  <el-tag :type="item.isShow ? 'success' : 'info'" size="small" effect="light">
                    {{ item.isShow ? '显示中' : '已隐藏' }}
                  </el-tag>
                </div>

                <div class="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <el-tag size="small" type="primary" effect="plain">
                    {{ item.gameType === 1 ? '端游' : item.gameType === 2 ? '手游' : '通用' }}
                  </el-tag>
                  <el-tag size="small" type="info" effect="plain">
                    排序 #{{ item.sortOrder ?? 0 }}
                  </el-tag>
                  <el-tag
                    v-if="item.skilledPositionStatus"
                    size="small"
                    type="warning"
                    effect="plain"
                  >
                    分路已启用
                  </el-tag>
                </div>
              </div>
            </div>

            <div class="mt-3 rounded-[7px] bg-[#f8fafc] px-3 py-2 text-xs">
              <div class="flex items-center justify-between text-[var(--el-text-color-secondary)]">
                <span>接单大区</span>
                <span>{{ parseRegions(item.orderReceivingRegion).length || 0 }} 个区服</span>
              </div>
              <div v-if="parseRegions(item.orderReceivingRegion).length" class="mt-1.5 flex flex-wrap gap-1">
                <el-tag
                  v-for="region in parseRegions(item.orderReceivingRegion).slice(0, 5)"
                  :key="region"
                  size="small"
                  effect="plain"
                  type="info"
                >
                  {{ region }}
                </el-tag>
                <el-tag
                  v-if="parseRegions(item.orderReceivingRegion).length > 5"
                  size="small"
                  effect="plain"
                  type="info"
                >
                  +{{ parseRegions(item.orderReceivingRegion).length - 5 }}
                </el-tag>
              </div>
              <div v-else class="mt-1 text-gray-400">
                未限制接单大区
              </div>
            </div>

            <div class="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#f1f5f9] pt-3">
              <div class="flex flex-wrap items-center gap-1.5">
                <el-button size="small" type="primary" plain @click="goProducts(item.id)">
                  商品列表
                </el-button>
                <el-button
                  v-hasPermi="['gamer:product-category:update']"
                  size="small"
                  @click="openProductTypeDialog(item.id, item.categoryName)"
                >
                  产品类型
                </el-button>
                <el-button size="small" @click="goLevels(item.id)">
                  等级分成
                </el-button>
              </div>
              <div class="flex items-center gap-1">
                <el-button
                  v-hasPermi="['gamer:product-category:update']"
                  link
                  type="primary"
                  size="small"
                  @click="openForm('update', item.id)"
                >
                  编辑
                </el-button>
                <el-button
                  v-hasPermi="['gamer:product-category:delete']"
                  link
                  type="danger"
                  size="small"
                  @click="handleDelete(item.id)"
                >
                  删除
                </el-button>
              </div>
            </div>
          </el-card>
        </el-col>
      </el-row>
    </div>

    <!-- 传统表格视图 -->
    <el-table
      v-else
      v-loading="loading"
      row-key="id"
      :data="list"
      :stripe="true"
      :show-overflow-tooltip="true"
      @selection-change="handleRowCheckboxChange"
    >
      <el-table-column type="selection" width="55" />
      <el-table-column label="ID" align="center" prop="id" width="80" />
      <el-table-column label="图标" align="center" prop="categoryIcon" width="90">
        <template #default="scope">
          <el-image
            v-if="scope.row.categoryIcon"
            :src="scope.row.categoryIcon"
            :preview-src-list="[scope.row.categoryIcon]"
            fit="cover"
            style="width: 46px; height: 46px; border-radius: 8px;"
            preview-teleported
          />
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="游戏名称" align="center" prop="categoryName" min-width="150" />
      <el-table-column label="终端" align="center" width="100">
        <template #default="{ row }">
          <el-tag size="small" effect="plain">
            {{ row.gameType === 1 ? '端游' : row.gameType === 2 ? '手游' : '通用' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="排序" align="center" prop="sortOrder" width="90" />
      <el-table-column label="是否显示" align="center" prop="isShow" width="110">
        <template #default="scope">
          <el-tag v-if="scope.row.isShow" type="success" effect="light">
            显示中
          </el-tag>
          <el-tag v-else type="info" effect="light">
            已隐藏
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" align="center" min-width="240" fixed="right">
        <template #default="scope">
          <el-button link type="primary" @click="goProducts(scope.row.id)">
            商品列表
          </el-button>
          <el-button
            v-hasPermi="['gamer:product-category:update']"
            link
            type="primary"
            @click="openProductTypeDialog(scope.row.id, scope.row.categoryName)"
          >
            产品类型
          </el-button>
          <el-button link type="primary" @click="goLevels(scope.row.id)">
            等级分成
          </el-button>
          <el-button
            v-hasPermi="['gamer:product-category:update']"
            link
            type="primary"
            @click="openForm('update', scope.row.id)"
          >
            编辑
          </el-button>
          <el-button
            v-hasPermi="['gamer:product-category:delete']"
            link
            type="danger"
            @click="handleDelete(scope.row.id)"
          >
            删除
          </el-button>
        </template>
      </el-table-column>
    </el-table>

    <Pagination
      v-model:page="queryParams.pageNo"
      v-model:limit="queryParams.pageSize"
      :total="total"
      @pagination="getList"
    />
  </ContentWrap>

  <ProductCategoryForm ref="formRef" @success="getList" />
  <ProductTypeDialog ref="productTypeDialogRef" />
</template>

<style scoped>
.game-config-card :deep(.el-card__body) {
  padding: 16px;
}
</style>
