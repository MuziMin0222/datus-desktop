import { app } from 'electron'
import { existsSync, mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'

import type { DesktopSettings } from '@shared/ipc'
import {
  bundledPythonFor,
  missingPayloadMessage,
  payloadDirFor,
  payloadTriple as payloadTripleOf,
  shimBinFor
} from './payload'

export const isDev = !app.isPackaged || process.env.DATUS_DESKTOP_DEV === '1'

export function dataRoot(): string {
  return process.env.DATUS_DESKTOP_USER_DATA || app.getPath('userData')
}

export function paths(): {
  root: string
  runtimeDir: string
  venvDir: string
  pythonPath: string
  uvPath: string
  configPath: string
  datusHome: string
  logsDir: string
  logFile: string
  markerFile: string
  fastembedCache: string
  uvCache: string
} {
  const root = dataRoot()
  const runtimeDir = join(root, 'runtime')
  const venvDir = join(runtimeDir, 'venv')
  const datusHome = join(root, 'datus-home')
  const logsDir = join(root, 'logs')
  return {
    root,
    runtimeDir,
    venvDir,
    pythonPath: process.platform === 'win32' ? join(venvDir, 'Scripts', 'python.exe') : join(venvDir, 'bin', 'python'),
    uvPath: uvBinaryPath(),
    configPath: join(datusHome, 'conf', 'agent.yml'),
    datusHome,
    logsDir,
    logFile: join(logsDir, 'datus-api.log'),
    markerFile: join(runtimeDir, 'runtime.json'),
    fastembedCache: join(runtimeDir, 'fastembed'),
    uvCache: join(runtimeDir, 'uv-cache')
  }
}

export function ensureDirs(): void {
  const p = paths()
  for (const dir of [p.runtimeDir, p.logsDir, join(p.datusHome, 'conf'), p.fastembedCache, p.uvCache]) {
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  }
}

export function resourcesRoot(): string {
  return isDev ? join(app.getAppPath(), 'resources') : join(process.resourcesPath, 'resources')
}

export function resourcePath(...parts: string[]): string {
  return join(resourcesRoot(), ...parts)
}

/** 安装包内置的离线 payload 的 triple 目录名（darwin-arm64 / win32-x64 …）。 */
export function payloadTriple(): string {
  return payloadTripleOf(process.platform, process.arch)
}

/** payload 目录；缺失说明安装包是坏的，直接说清楚怎么修。 */
export function payloadDir(): string {
  const dir = payloadDirFor(resourcesRoot(), payloadTriple())
  if (!existsSync(dir)) throw new Error(missingPayloadMessage(dir))
  return dir
}

/** 安装包自带的 Python（不再 uv python install 联网下载）。 */
export function bundledPythonPath(): string {
  const python = bundledPythonFor(resourcesRoot(), payloadTriple())
  if (!existsSync(python)) throw new Error(missingPayloadMessage(join(python, '..', '..')))
  return python
}

/** 浏览器入口的前端静态资源。 */
export function webchatDir(): string {
  return resourcePath('webchat')
}

/** srt 命令放这里：用户数据目录，可写、无需管理员。 */
export function shimBinDir(): string {
  return shimBinFor(dataRoot())
}

function platformTriple(): string {
  const arch = process.arch === 'arm64' ? 'arm64' : 'x64'
  if (process.platform === 'darwin') return `darwin-${arch}`
  if (process.platform === 'win32') return 'win32-x64'
  return `linux-${arch}`
}

export function uvBinaryPath(): string {
  const override = process.env.DATUS_UV_PATH
  if (override) return resolve(override)
  const name = process.platform === 'win32' ? 'uv.exe' : 'uv'
  return resourcePath('uv', platformTriple(), name)
}

export function devPythonPath(): string | undefined {
  const override = process.env.DATUS_DEV_PYTHON
  if (override) return override
  const repo = process.env.DATUS_REPO || resolve(app.getAppPath(), '..', 'Datus-agent')
  const candidate =
    process.platform === 'win32' ? join(repo, '.venv', 'Scripts', 'python.exe') : join(repo, '.venv', 'bin', 'python')
  return existsSync(candidate) ? candidate : undefined
}

/** 本机有没有可用的离线运行时。
 *
 * 判据是「payload 目录真的在」，而不是「平台在列表里」：Linux 与 Intel mac 的安装包
 * 目前不带 payload，硬说支持会让用户首启看到「payload 缺失，请重装」这种无解提示。 */
export function localPayloadPresent(): boolean {
  return existsSync(payloadDirFor(resourcesRoot(), payloadTriple()))
}

export function localModeSupported(): boolean {
  if (isDev) return Boolean(devPythonPath())
  return localPayloadPresent()
}

export function resolveWorkspace(settings: DesktopSettings): string {
  return settings.workspace || resolve(app.getPath('documents'), 'Datus')
}
