import { join } from 'node:path'

/** 安装包里的离线 payload 由 `server/build-payload.sh` 生产，按 triple 分目录。 */
export interface AgentPinOffline {
  wheels?: string
  python?: string
  lock?: string
}

export interface AgentPinLike {
  datusAgentVersion?: string
  offline?: AgentPinOffline
  plugins?: Array<{ name: string; wheel: string; version?: string }>
}

/** build 脚本用的 triple 命名（darwin-arm64 / darwin-x64 / win32-x64）。 */
export function payloadTriple(platform: NodeJS.Platform | string, arch: string): string {
  if (platform === 'darwin') return arch === 'arm64' ? 'darwin-arm64' : 'darwin-x64'
  if (platform === 'win32') return 'win32-x64'
  return `${platform}-${arch}`
}

export function payloadDirFor(resourcesRoot: string, triple: string): string {
  return join(resourcesRoot, 'payload', triple)
}

export function bundledPythonFor(resourcesRoot: string, triple: string): string {
  const dir = join(payloadDirFor(resourcesRoot, triple), 'python')
  return triple.startsWith('win32') ? join(dir, 'python.exe') : join(dir, 'bin', 'python3')
}

/** srt 命令装到用户数据目录下的 bin，不需要管理员权限。 */
export function shimBinFor(dataRoot: string): string {
  return join(dataRoot, 'bin')
}

export function missingPayloadMessage(dir: string): string {
  return `安装包缺少离线 payload（${dir}），请重新安装 Datus Desktop`
}

/**
 * 要不要重建运行时。
 *
 * 三件事都得比：后端版本、插件 wheel 路径（插件升级要重建）、以及 payload 本身的内容指纹
 * （版本号不变但依赖闭包换了，也得重装——`offline` 字段是常量模板，比它没有意义）。
 */
export function needsReinstall(
  marker: (AgentPinLike & { payloadRevision?: string }) | undefined,
  pin: AgentPinLike,
  payloadRevision: string
): boolean {
  if (!marker) return true
  if (marker.datusAgentVersion !== pin.datusAgentVersion) return true
  if (marker.payloadRevision !== payloadRevision) return true
  return JSON.stringify(marker.plugins ?? []) !== JSON.stringify(pin.plugins ?? [])
}
