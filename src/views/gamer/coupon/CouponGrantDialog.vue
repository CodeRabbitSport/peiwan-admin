<script setup lang="ts">
import type {
  CouponAudienceScope,
  CouponTimeDimension,
  CouponTimeDirection,
  GrantCandidateUser,
} from './couponGrant'

import { AccOrderApi } from '@/api/gamer/accorder'
import type { Coupon } from '@/api/gamer/coupon'
import { CouponApi } from '@/api/gamer/coupon'
import { ServiceOrderApi } from '@/api/gamer/serviceorder'
import { UserCouponApi } from '@/api/gamer/usercoupon'
import { UserInfoApi } from '@/api/gamer/userinfo'
import UserSelectInput from '@/components/UserSelectInput/index.vue'
import { fenToYuan } from '@/utils'

import {
  buildUserCouponGrantPayloads,
  filterEligibleUserIds,
} from './couponGrant'

defineOptions({ name: 'CouponGrantDialog' })

const emit = defineEmits<{ success: [] }>()
const message = useMessage()

const visible = shallowRef(false)
const submitting = shallowRef(false)
const couponLoading = shallowRef(false)
const audienceLoading = shallowRef(false)

const couponOptions = ref<Coupon[]>([])
const candidateUsers = ref<GrantCandidateUser[]>([])
const consumedAtMap = shallowRef<Map<number, number>>(new Map())

const pickerUserId = shallowRef<number | undefined>(undefined)
const selectedUsers = ref<{ id: number, label: string }[]>([])

const form = reactive({
  couponId: undefined as number | undefined,
  audience: 'specific' as CouponAudienceScope,
  timeDimension: 'none' as CouponTimeDimension,
  timeDirection: 'after' as CouponTimeDirection,
  cutoffTime: '' as string,
  quantityPerUser: 1,
})

const selectedCoupon = computed(() =>
  couponOptions.value.find(item => item.id === form.couponId),
)

const matchedUserIds = computed(() =>
  filterEligibleUserIds(candidateUsers.value, consumedAtMap.value, {
    audience: form.audience,
    selectedUserIds: selectedUsers.value.map(u => u.id),
    timeDimension: form.audience === 'specific' ? 'none' : form.timeDimension,
    timeDirection: form.timeDirection,
    cutoffTime: form.cutoffTime || undefined,
  }),
)

function formatCouponSummary(coupon: Coupon) {
  const typeLabel
    = coupon.couponType === 1 ? '满减券' : coupon.couponType === 2 ? '折扣券' : '无门槛券'
  const benefit
    = coupon.couponType === 2
      ? `${Number(coupon.couponAmount || 100) / 10}折`
      : `减 ¥${fenToYuan(coupon.couponAmount || 0)}`
  const threshold
    = coupon.couponType === 3 || !coupon.couponMinOrderAmount
      ? '无门槛'
      : `满 ¥${fenToYuan(coupon.couponMinOrderAmount)}`
  return `${coupon.couponName || `券#${coupon.id}`}（${typeLabel} · ${threshold}${benefit} · 有效${coupon.validityDays || 30}天）`
}

async function loadCoupons() {
  couponLoading.value = true
  try {
    const res = await CouponApi.getCouponPage({ pageNo: 1, pageSize: 100 })
    couponOptions.value = res?.list || []
  }
  catch {
    couponOptions.value = []
  }
  finally {
    couponLoading.value = false
  }
}

async function loadAudiencePoolIfNeeded() {
  if (form.audience === 'specific' || candidateUsers.value.length > 0) return
  audienceLoading.value = true
  try {
    const users: GrantCandidateUser[] = []
    let pageNo = 1
    let total = 0
    do {
      const data = await UserInfoApi.getUserInfoPage({ pageNo, pageSize: 100 })
      const batch = (data?.list || []) as GrantCandidateUser[]
      users.push(...batch)
      total = data?.total || 0
      if (!batch.length || pageNo >= 10) break
      pageNo++
    } while (users.length < total)

    const [servicePaid, accPaid] = await Promise.all([
      ServiceOrderApi.getServiceOrderPage({ pageNo: 1, pageSize: 100, payStatus: 1 }).catch(() => ({ list: [] })),
      AccOrderApi.getAccOrderPage({ pageNo: 1, pageSize: 100, payStatus: 1 }).catch(() => ({ list: [] })),
    ])

    const nextMap = new Map<number, number>()
    for (const order of [...(servicePaid?.list || []), ...(accPaid?.list || [])]) {
      const uid = Number(order?.userId)
      if (!uid) continue
      const ts = new Date(order.payTime || order.createTime || Date.now()).getTime()
      const prev = nextMap.get(uid) || 0
      if (Number.isFinite(ts) && ts > prev) nextMap.set(uid, ts)
    }

    candidateUsers.value = users
    consumedAtMap.value = nextMap
  }
  finally {
    audienceLoading.value = false
  }
}

watch(
  () => form.audience,
  (val) => {
    if (val === 'unconsumed' && form.timeDimension === 'consume') {
      form.timeDimension = 'register'
    }
    if (val !== 'specific') {
      void loadAudiencePoolIfNeeded()
    }
  },
)

async function handlePickUser(userId?: number) {
  if (!userId) return
  if (!selectedUsers.value.some(item => item.id === userId)) {
    let label = `UID ${userId}`
    try {
      const user = await UserInfoApi.getUserInfo(userId)
      if (user?.nickname) label = `${user.nickname} (ID:${userId})`
    }
    catch {}
    selectedUsers.value.push({ id: userId, label })
  }
  pickerUserId.value = undefined
}

function removeSelectedUser(userId: number) {
  selectedUsers.value = selectedUsers.value.filter(item => item.id !== userId)
}

async function open(presetCoupon?: Coupon) {
  visible.value = true
  form.couponId = presetCoupon?.id
  form.audience = 'specific'
  form.timeDimension = 'none'
  form.timeDirection = 'after'
  form.cutoffTime = ''
  form.quantityPerUser = 1
  selectedUsers.value = []
  pickerUserId.value = undefined
  await loadCoupons()
  if (!form.couponId && couponOptions.value[0]) {
    form.couponId = couponOptions.value[0].id
  }
}

async function handleSubmit() {
  if (!selectedCoupon.value) {
    message.warning('请先选择要发放的优惠券')
    return
  }
  if (form.audience !== 'specific' && form.timeDimension !== 'none' && !form.cutoffTime) {
    message.warning('请选择筛选时间点')
    return
  }
  if (!matchedUserIds.value.length) {
    message.warning(
      form.audience === 'specific'
        ? '请至少选择 1 位发放用户'
        : '当前筛选条件下没有匹配的用户',
    )
    return
  }

  const payloads = buildUserCouponGrantPayloads({
    coupon: selectedCoupon.value,
    userIds: matchedUserIds.value,
    quantityPerUser: form.quantityPerUser,
  })

  try {
    await message.confirm(
      `确认向 ${matchedUserIds.value.length} 位用户每人发放 ${form.quantityPerUser} 张「${selectedCoupon.value.couponName}」（共 ${payloads.length} 张）？`,
    )
  }
  catch {
    return
  }

  submitting.value = true
  try {
    let successCount = 0
    for (const payload of payloads) {
      await UserCouponApi.createUserCoupon(payload)
      successCount++
    }
    message.success(`成功发放 ${successCount} 张优惠券`)
    visible.value = false
    emit('success')
  }
  catch {
    message.error('部分或全部优惠券发放失败，请在领券记录中核对')
  }
  finally {
    submitting.value = false
  }
}

defineExpose({ open })
</script>

<template>
  <el-dialog
    v-model="visible"
    title="发放优惠券"
    width="620px"
    :close-on-click-modal="false"
    destroy-on-close
  >
    <el-form v-loading="audienceLoading" :model="form" label-width="105px">
      <el-form-item label="选择优惠券" required>
        <el-select
          v-model="form.couponId"
          filterable
          :loading="couponLoading"
          placeholder="请选择要发放的优惠券"
          class="!w-full"
        >
          <el-option
            v-for="coupon in couponOptions"
            :key="coupon.id"
            :label="formatCouponSummary(coupon)"
            :value="coupon.id"
          />
        </el-select>
      </el-form-item>

      <el-form-item label="发放对象" required>
        <el-radio-group v-model="form.audience">
          <el-radio-button value="specific">
            指定用户
          </el-radio-button>
          <el-radio-button value="all">
            全部用户
          </el-radio-button>
          <el-radio-button value="consumed">
            消费过的用户
          </el-radio-button>
          <el-radio-button value="unconsumed">
            未消费用户
          </el-radio-button>
        </el-radio-group>
      </el-form-item>

      <!-- 指定用户：复用现有 UserSelectInput 并支持多选标签叠加 -->
      <el-form-item v-if="form.audience === 'specific'" label="选择用户" required>
        <div class="w-full flex flex-col gap-2">
          <UserSelectInput
            v-model="pickerUserId"
            placeholder="点击搜索并添加发放用户（支持多选叠加）"
            @change="handlePickUser"
          />
          <div v-if="selectedUsers.length" class="flex flex-wrap gap-1.5 rounded-[6px] bg-[#f8fafc] p-2">
            <el-tag
              v-for="u in selectedUsers"
              :key="u.id"
              closable
              type="primary"
              effect="light"
              @close="removeSelectedUser(u.id)"
            >
              {{ u.label }}
            </el-tag>
          </div>
          <span v-else class="text-xs text-[var(--el-text-color-secondary)]">
            已选 0 人，可通过上方选择器连续添加多位老板
          </span>
        </div>
      </el-form-item>

      <!-- 人群分群时间筛选（之前 / 之后） -->
      <template v-else>
        <el-form-item label="时间条件">
          <div class="w-full flex flex-wrap items-center gap-2">
            <el-select v-model="form.timeDimension" class="!w-[150px]">
              <el-option label="不限时间" value="none" />
              <el-option label="按注册时间" value="register" />
              <el-option
                v-if="form.audience !== 'unconsumed'"
                label="按最近消费时间"
                value="consume"
              />
            </el-select>

            <el-radio-group v-if="form.timeDimension !== 'none'" v-model="form.timeDirection">
              <el-radio-button value="before">
                在此之前
              </el-radio-button>
              <el-radio-button value="after">
                在此之后
              </el-radio-button>
            </el-radio-group>
          </div>
        </el-form-item>

        <el-form-item v-if="form.timeDimension !== 'none'" label="筛选时间点" required>
          <el-date-picker
            v-model="form.cutoffTime"
            type="datetime"
            value-format="YYYY-MM-DD HH:mm:ss"
            format="YYYY-MM-DD HH:mm:ss"
            placeholder="请选择时间分界点"
            class="!w-[260px]"
          />
        </el-form-item>
      </template>

      <el-form-item label="每人张数" required>
        <el-input-number
          v-model="form.quantityPerUser"
          :min="1"
          :max="20"
          :step="1"
          :precision="0"
        />
      </el-form-item>

      <el-alert
        type="info"
        :closable="false"
        show-icon
        :title="`预计发放对象：${matchedUserIds.length} 位用户，共生成 ${matchedUserIds.length * form.quantityPerUser} 张系统发放优惠券`"
      />
    </el-form>

    <template #footer>
      <el-button :disabled="submitting" @click="visible = false">
        取消
      </el-button>
      <el-button
        type="primary"
        :loading="submitting"
        :disabled="!selectedCoupon || !matchedUserIds.length"
        @click="handleSubmit"
      >
        确认发券
      </el-button>
    </template>
  </el-dialog>
</template>
