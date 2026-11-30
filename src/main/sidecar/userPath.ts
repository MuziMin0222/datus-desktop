/**
 * 把目录并进用户的 PATH 字符串（纯函数，方便测）。
 *
 * 已经被包含就原样返回——注意 Windows 大小写不敏感，且路径里常有空格和中文。
 */
export function mergeUserPath(existing: string, dir: string, platform: string): string {
  const sep = platform === 'win32' ? ';' : ':'
  const normalize = platform === 'win32' ? (v: string) => v.trim().toLowerCase() : (v: string) => v.trim()
  const wanted = normalize(dir)
  const items = existing
    .split(sep)
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
  if (items.some((item) => normalize(item) === wanted)) return items.join(sep)
  return [...items, dir].join(sep)
}
