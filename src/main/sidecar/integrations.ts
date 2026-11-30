import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

import { run, runCapture } from './exec'
import { shimContent, shouldReplaceShim } from './shim'
import { mergeUserPath } from './userPath'

type Logger = (line: string) => void

const PATH_BEGIN = '# >>> datus desktop srt'
const PATH_END = '# <<< datus desktop srt'

/** 各 harness 的 skill 目录（只处理已存在的，不替用户创建工具目录）。 */
const HARNESS_SKILL_DIRS: Array<[string, string]> = [
  ['dsh', '.dsh/skills'],
  ['claude', '.claude/skills'],
  ['qoder', '.qoder/skills'],
  ['opencode', '.config/opencode/skills'],
  ['cursor', '.cursor/skills']
]

/** 把 `srt` 命令写到可写的 bin 目录（用户数据目录，不用管理员权限）。 */
export function installSrtShim(python: string, binDir: string, log: Logger): string | undefined {
  const isWin = process.platform === 'win32'
  const target = join(binDir, isWin ? 'srt.cmd' : 'srt')
  let existing: string | undefined
  try {
    existing = existsSync(target) ? readFileSync(target, 'utf-8') : undefined
  } catch {
    existing = undefined
  }
  if (!shouldReplaceShim(existing)) {
    log(`已有同名的 srt（${target}），跳过；如需改用请自行替换`)
    return undefined
  }
  if (!existsSync(binDir)) mkdirSync(binDir, { recursive: true })
  writeFileSync(target, shimContent(python, isWin ? 'cmd' : 'sh'), { mode: 0o755 })
  log(`已注册 srt 命令：${target}`)
  return target
}

/** 把 srt 的三个 skill 铺到用户已有的 harness 目录里；失败只记日志。 */
export async function installSkills(python: string, home: string, log: Logger): Promise<string[]> {
  const done: string[] = []
  for (const [harness, rel] of HARNESS_SKILL_DIRS) {
    if (!existsSync(join(home, rel))) continue
    try {
      await run(python, ['-m', 'srt_plugin.cli', 'skill', 'install', '--for', harness, '--home', home])
      done.push(harness)
    } catch (error) {
      log(`装 skill 到 ${harness} 失败（不影响使用）：${error instanceof Error ? error.message : String(error)}`)
    }
  }
  if (done.length > 0) log(`已铺 skill 到 ${done.join(' / ')}`)
  return done
}

/** 把 binDir 加进用户的 PATH：mac 写 ~/.zprofile，Windows 写用户级环境变量。 */
export async function ensurePath(binDir: string, log: Logger): Promise<void> {
  if (process.platform === 'win32') {
    // 读不到就别写：把「读失败」当成空 PATH 写回去，会把用户原有的 PATH 整段抹掉。
    let current: string
    try {
      current = await runCapture('powershell', [
        '-NoProfile',
        '-Command',
        "[Environment]::GetEnvironmentVariable('Path','User')"
      ])
    } catch (error) {
      log(`读不到用户 PATH（${String(error)}），这次不改 PATH；需要手动把 ${binDir} 加进去`)
      return
    }
    const merged = mergeUserPath(current, binDir, 'win32')
    if (merged === current.trim()) {
      log('用户 PATH 里已经有 srt 目录')
      return
    }
    await run('powershell', [
      '-NoProfile',
      '-Command',
      `[Environment]::SetEnvironmentVariable('Path', '${merged.replace(/'/g, "''")}', 'User')`
    ])
    log(`已把 ${binDir} 写进用户 PATH（重开终端后生效）`)
    return
  }

  const profile = join(homedir(), '.zprofile')
  const existing = existsSync(profile) ? readFileSync(profile, 'utf-8') : ''
  const block = `${PATH_BEGIN}\nexport PATH="${binDir}:$PATH"\n${PATH_END}`
  const pattern = new RegExp(`${PATH_BEGIN}[\\s\\S]*?${PATH_END}`)
  const next = pattern.test(existing)
    ? existing.replace(pattern, block)
    : `${existing.replace(/\n?$/, '\n')}${block}\n`
  if (next === existing) {
    log('~/.zprofile 里已经有 srt 目录')
    return
  }
  writeFileSync(profile, next)
  log(`已把 ${binDir} 写进 ~/.zprofile（重开终端后生效）`)
}
