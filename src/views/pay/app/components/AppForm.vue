<script lang="ts" setup>
import * as AppApi from '@/api/pay/app'
import * as SocialClientApi from '@/api/system/social/client'
import { CommonStatusEnum } from '@/utils/constants'
import { DICT_TYPE, getIntDictOptions } from '@/utils/dict'

defineOptions({ name: 'PayAppForm' })

// 提供 open 方法，用于打开弹窗

/** 提交表单 */
const emit = defineEmits(['success'])
const { t } = useI18n() // 国际化
const message = useMessage() // 消息弹窗

const dialogVisible = ref(false) // 弹窗的是否展示
const dialogTitle = ref('') // 弹窗的标题
const formLoading = ref(false) // 表单的加载中：1）修改时的数据加载；2）提交的按钮禁用
const formType = ref('') // 表单的类型：create - 新增；update - 修改
const clientOptions = ref<SocialClientApi.SocialClientOption[]>([])
const mpOptions = computed(() => clientOptions.value.filter(client => client.socialType === 31))
const maOptions = computed(() => clientOptions.value.filter(client => client.socialType === 34))
const formData = ref<Partial<AppApi.AppVO>>({
  id: undefined,
  name: '',
  appKey: '',
  status: CommonStatusEnum.ENABLE,
  remark: undefined,
  orderNotifyUrl: undefined,
  refundNotifyUrl: undefined,
  transferNotifyUrl: undefined,
})
const formRules = reactive({
  name: [{ required: true, message: '应用名不能为空', trigger: 'blur' }],
  appKey: [{ required: true, message: '应用标识不能为空', trigger: 'blur' }],
  status: [{ required: true, message: '开启状态不能为空', trigger: 'blur' }],
})
const formRef = ref() // 表单 Ref

/** 打开弹窗 */
async function open(type: string, id?: number) {
  dialogVisible.value = true
  dialogTitle.value = t(`action.${type}`)
  formType.value = type
  resetForm()
  formLoading.value = true
  try {
    const [clients, app] = await Promise.all([
      SocialClientApi.getSocialClientSimpleList(),
      id ? AppApi.getApp(id) : AppApi.getDefaultNotifyConfig(),
    ])
    clientOptions.value = clients
    formData.value = { ...formData.value, ...app }
  }
  finally {
    formLoading.value = false
  }
}
defineExpose({ open }) // 定义 success 事件，用于操作成功后的回调
async function submitForm() {
  // 校验表单
  if (!formRef.value) return
  const valid = await formRef.value.validate()
  if (!valid) return
  // 提交请求
  formLoading.value = true
  try {
    const data: AppApi.AppSaveReqVO = {
      id: formData.value.id,
      name: formData.value.name!,
      appKey: formData.value.appKey!,
      status: formData.value.status!,
      remark: formData.value.remark,
      wxMpClientId: formData.value.wxMpClientId || null,
      wxMaClientId: formData.value.wxMaClientId || null,
      updateWechatBindings: true,
    }
    if (formType.value === 'create') {
      await AppApi.createApp(data)
      message.success(t('common.createSuccess'))
    }
    else {
      await AppApi.updateApp(data)
      message.success(t('common.updateSuccess'))
    }
    dialogVisible.value = false
    // 发送操作成功的事件
    emit('success')
  }
  finally {
    formLoading.value = false
  }
}

/** 重置表单 */
function resetForm() {
  formData.value = {
    id: undefined,
    name: '',
    status: CommonStatusEnum.ENABLE,
    remark: undefined,
    orderNotifyUrl: undefined,
    refundNotifyUrl: undefined,
    transferNotifyUrl: undefined,
    appKey: '',
  }
  formRef.value?.resetFields()
}
</script>

<template>
  <Dialog v-model="dialogVisible" :title="dialogTitle">
    <el-form
      ref="formRef"
      v-loading="formLoading"
      :model="formData"
      :rules="formRules"
      label-width="160px"
    >
      <el-form-item label="应用名" prop="name">
        <el-input v-model="formData.name" placeholder="请输入应用名" />
      </el-form-item>
      <el-form-item label="应用标识" prop="appKey">
        <el-input v-model="formData.appKey" placeholder="请输入应用标识" />
      </el-form-item>
      <el-form-item label="关联公众号" prop="wxMpClientId">
        <el-select v-model="formData.wxMpClientId" clearable filterable placeholder="请选择对应公众号" class="w-full">
          <el-option
            v-for="client in mpOptions" :key="client.id" :value="client.id"
            :label="`${client.name}（${client.clientId}）${client.status === 1 ? ' · 已停用' : ''}`"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="关联小程序" prop="wxMaClientId">
        <el-select v-model="formData.wxMaClientId" clearable filterable placeholder="请选择对应小程序" class="w-full">
          <el-option
            v-for="client in maOptions" :key="client.id" :value="client.id"
            :label="`${client.name}（${client.clientId}）${client.status === 1 ? ' · 已停用' : ''}`"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="开启状态" prop="status">
        <el-radio-group v-model="formData.status">
          <el-radio
            v-for="dict in getIntDictOptions(DICT_TYPE.COMMON_STATUS)"
            :key="dict.value"
            :value="dict.value"
          >
            {{ dict.label }}
          </el-radio>
        </el-radio-group>
      </el-form-item>
      <el-form-item label="支付结果的回调地址" prop="orderNotifyUrl">
        <el-input :model-value="formData.orderNotifyUrl" readonly />
      </el-form-item>
      <el-form-item label="退款结果的回调地址" prop="refundNotifyUrl">
        <el-input :model-value="formData.refundNotifyUrl" readonly />
      </el-form-item>
      <!-- <el-form-item label="转账结果的回调地址" prop="transferNotifyUrl">
        <el-input v-model="formData.transferNotifyUrl" placeholder="请输入转账结果的回调地址" />
      </el-form-item> -->
      <el-form-item label="备注" prop="remark">
        <el-input v-model="formData.remark" placeholder="请输入备注" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button :disabled="formLoading" type="primary" @click="submitForm">
        确 定
      </el-button>
      <el-button @click="dialogVisible = false">
        取 消
      </el-button>
    </template>
  </Dialog>
</template>
