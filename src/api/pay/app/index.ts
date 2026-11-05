import request from '@/config/axios'

export interface AppVO {
  id: number
  appKey: string
  wxMpClientId?: number | null
  wxMaClientId?: number | null
  updateWechatBindings?: boolean
  name: string
  status: number
  remark: string
  payNotifyUrl: string
  orderNotifyUrl: string
  refundNotifyUrl: string
  transferNotifyUrl: string
  merchantId: number
  merchantName: string
  createTime: Date
}

export interface AppPageReqVO extends PageParam {
  name?: string
  status?: number
  remark?: string
  payNotifyUrl?: string
  refundNotifyUrl?: string
  transferNotifyUrl?: string
  merchantName?: string
  createTime?: Date[]
}

export interface AppUpdateStatusReqVO {
  id: number
  status: number
}

export type AppSaveReqVO = Pick<AppVO, 'appKey' | 'name' | 'status'>
  & Partial<Pick<AppVO, 'id' | 'remark' | 'wxMpClientId' | 'wxMaClientId' | 'updateWechatBindings'>>

export interface AppNotifyConfigVO {
  orderNotifyUrl: string
  refundNotifyUrl: string
}

// 新建应用的业务回调由后端按当前环境配置提供
export function getDefaultNotifyConfig(): Promise<AppNotifyConfigVO> {
  return request.get({ url: '/pay/app/default-notify-config' })
}

// 查询列表支付应用
export function getAppPage(params: AppPageReqVO) {
  return request.get({ url: '/pay/app/page', params })
}

// 查询详情支付应用
export function getApp(id: number) {
  return request.get({ url: `/pay/app/get?id=${id}` })
}

// 新增支付应用
export function createApp(data: AppSaveReqVO) {
  return request.post({ url: '/pay/app/create', data })
}

// 修改支付应用
export function updateApp(data: AppSaveReqVO) {
  return request.put({ url: '/pay/app/update', data })
}

// 支付应用信息状态修改
export function changeAppStatus(data: AppUpdateStatusReqVO) {
  return request.put({ url: '/pay/app/update-status', data })
}

// 删除支付应用
export function deleteApp(id: number) {
  return request.delete({ url: `/pay/app/delete?id=${id}` })
}

// 获得支付应用列表
export function getAppList() {
  return request.get({
    url: '/pay/app/list',
  })
}
