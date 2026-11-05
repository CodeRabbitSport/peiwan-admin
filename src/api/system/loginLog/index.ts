import request from '@/config/axios'

export interface LoginLogVO {
  terminal?: number
  socialType?: number
  socialClientId?: number
  wechatAppId?: string
  id: number
  logType: number
  traceId: number
  userId: number
  userType: number
  username: string
  result: number
  status: number
  userIp: string
  userAgent: string
  createTime: Date
}

// 查询登录日志列表
export function getLoginLogPage(params: PageParam) {
  return request.get({ url: '/system/login-log/page', params })
}

// 导出登录日志
export function exportLoginLog(params) {
  return request.download({ url: '/system/login-log/export-excel', params })
}
