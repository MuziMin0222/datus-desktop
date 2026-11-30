import { spawn, type ChildProcess } from 'node:child_process'
import { createServer } from 'node:net'
import { dirname } from 'node:path'
import { networkInterfaces } from 'node:os'

import type { WebEntryStatus } from '@shared/ipc'
import { prependPathDir } from './pathEnv'
import { sanitizeProxyEnv } from './proxyEnv'

const PORT_CANDIDATES = Array.from({ length: 11 }, (_, index) => 7000 + index)
const READY_TIMEOUT_MS = 60_000
const READY_INTERVAL_MS = 400

/** 浏览器入口默认从 7000 起，装不下来就顺着往下找一个完全没被占的端口。 */
export function firstFreePort(candidates: number[], isFree: (port: number) => boolean): number {
  for (const port of candidates) {
    if (isFree(port)) return port
  }
  const first = candidates[0]
  const last = candidates[candidates.length - 1]
  throw new Error(`端口 ${first}-${last} 都被占用，请先释放一个`)
}

/**
 * 局域网访问地址。
 *
 * 挑第一个非回环 IPv4（跳过 169.254 这种自分配地址），都没有就退回 127.0.0.1 ——
 * 用户多半是在同一网段的 Windows 机器上打开它。
 */
export function lanUrlFor(port: number, interfaces: NetworkInterface[]): string {
  for (const info of interfaces) {
    if (info.family !== 'IPv4' || info.internal) continue
    if (info.address.startsWith('169.254.')) continue
    return `http://${info.address}:${port}`
  }
  return `http://127.0.0.1:${port}`
}

/** 本机所有网络接口拍平成一个列表。 */
export function localInterfaces(): NetworkInterface[] {
  return Object.values(networkInterfaces()).flatMap((list) => list ?? [])
}

type NetworkInterface = {
  address: string
  family: string
  internal: boolean
}

/** `datus --web` 的第二个进程：给局域网浏览器用的聊天页面。 */
export class WebEntry {
  private child: ChildProcess | null = null
  private port: number | null = null
  private webUrl: string | null = null

  constructor(private readonly log: (line: string) => void = () => undefined) {}

  status(): WebEntryStatus {
    return { running: this.child !== null, port: this.port, url: this.webUrl }
  }

  async start(python: string, configPath: string, workspace: string): Promise<WebEntryStatus> {
    if (this.child) return this.status()
    const port = await this.pickPort()
    // 延迟 import：paths 依赖 electron 的 app，单测里不该被拉进来
    const { paths, webchatDir } = await import('./paths')
    const p = paths()
    const args = [
      '-m',
      'datus.cli.main',
      '--config',
      configPath,
      '--web',
      '--host',
      '0.0.0.0',
      '--port',
      String(port),
      '--chatbot-dist',
      webchatDir()
    ]
    this.log(`spawning web entry: ${python} ${args.join(' ')} (cwd=${workspace})`)
    const child = spawn(python, args, {
      cwd: workspace,
      env: sanitizeProxyEnv(prependPathDir({ ...process.env, PYTHONUNBUFFERED: '1' }, dirname(p.uvPath))),
      stdio: ['ignore', 'pipe', 'pipe']
    })
    this.child = child
    this.port = port
    const pipe = (stream: 'stdout' | 'stderr') => (chunk: Buffer) => {
      for (const line of chunk.toString().split(/\r?\n/)) {
        if (line) this.log(`[web ${stream}] ${line}`)
      }
    }
    child.stdout?.on('data', pipe('stdout'))
    child.stderr?.on('data', pipe('stderr'))
    child.on('exit', (code, signal) => {
      this.log(`web entry exited (code=${code} signal=${signal})`)
      this.child = null
      this.webUrl = null
    })
    // 起不来就自己收尸：留着半死的子进程会让下次点 Start 直接返回 running:true 却没有地址。
    try {
      await this.waitReady(port)
    } catch (error) {
      await this.stop()
      throw error
    }
    this.webUrl = lanUrlFor(port, localInterfaces())
    this.log(`browser entry ready: ${this.webUrl}`)
    return this.status()
  }

  async stop(): Promise<WebEntryStatus> {
    const child = this.child
    this.child = null
    this.port = null
    this.webUrl = null
    if (child?.pid) {
      if (process.platform === 'win32') {
        await new Promise<void>((resolvePromise) => {
          const killer = spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'])
          killer.on('exit', () => resolvePromise())
          killer.on('error', () => resolvePromise())
        })
      } else {
        child.kill('SIGTERM')
      }
    }
    return this.status()
  }

  /** 真正占用要通过监听来试，所以这里是异步的。 */
  private async pickPort(): Promise<number> {
    for (const candidate of PORT_CANDIDATES) {
      if (await portIsFree(candidate)) return candidate
    }
    const first = PORT_CANDIDATES[0]
    const last = PORT_CANDIDATES[PORT_CANDIDATES.length - 1]
    throw new Error(`端口 ${first}-${last} 都被占用，请先释放一个`)
  }

  private async waitReady(port: number): Promise<void> {
    const deadline = Date.now() + READY_TIMEOUT_MS
    while (Date.now() < deadline) {
      // datus 的配置有问题时会打印 usage 然后静默退出（exit 0），别傻等 60 秒
      if (!this.child) {
        throw new Error('浏览器入口进程退出了，多半是 conf/agent.yml 有问题，看日志里的 usage 或报错')
      }
      try {
        const response = await fetch(`http://127.0.0.1:${port}/`, { signal: AbortSignal.timeout(1_500) })
        if (response.ok) return
      } catch {
        // not up yet
      }
      await sleep(READY_INTERVAL_MS)
    }
    throw new Error(`浏览器入口在 ${READY_TIMEOUT_MS / 1000}s 内没起来，看日志确认端口 ${port} 是否被占`)
  }
}

async function portIsFree(port: number): Promise<boolean> {
  return new Promise((resolvePromise) => {
    const server = createServer()
    server.unref()
    server.on('error', () => resolvePromise(false))
    server.listen(port, '0.0.0.0', () => server.close(() => resolvePromise(true)))
  })
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolvePromise) => setTimeout(resolvePromise, ms))
}
