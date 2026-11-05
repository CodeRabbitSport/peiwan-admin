export const terminalLabels: Record<number, string> = {
  0: '未知',
  10: '微信小程序',
  11: '微信公众号',
  20: 'H5 网页',
  31: '手机 App',
}

export function registrationSource(row: { registerTerminal?: number, registerAppId?: string }) {
  const terminal = row.registerTerminal == null ? '历史来源未知' : terminalLabels[row.registerTerminal] || '未知'
  if (row.registerAppId) return `${terminal} · ${row.registerAppId}`
  return row.registerTerminal === 10 || row.registerTerminal === 11 ? `${terminal} · 历史应用未记录` : terminal
}
