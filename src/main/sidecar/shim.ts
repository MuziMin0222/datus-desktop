/** 生成 srt 命令的包装脚本内容：直接调插件里的 CLI，不依赖用户自己装。 */
export function shimContent(python: string, kind: 'sh' | 'cmd'): string {
  if (kind === 'cmd') {
    return `@echo off\r\n"${python}" -m srt_plugin.cli %*\r\n`
  }
  return `#!/bin/sh\n# 由 Datus Desktop 生成：调用安装包自带的 Python 与 srt 插件\nexec "${python}" -m srt_plugin.cli "$@"\n`
}

/**
 * 能不能覆盖已存在的 srt。
 *
 * 用户机器上可能已经有别人装的 srt（别的工具、自己写的脚本）——只在确认是我们
 * 生成的包装脚本时才覆盖，否则宁可留着并在日志里说一声。
 */
export function shouldReplaceShim(existing: string | undefined): boolean {
  if (existing === undefined) return true
  return existing.includes('srt_plugin.cli')
}
