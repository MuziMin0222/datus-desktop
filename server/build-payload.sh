#!/usr/bin/env bash
# 构建离线 payload：内嵌 CPython + 依赖 wheel 闭包 + 浏览器前端。
#
# 一份 payload 两个消费者：Electron 安装包（首启建 venv）与将来的服务器包。
# 产物落在 resources/ 下，随 electron-builder 的 extraResources 一起进安装包。
#
# 用法：
#   bash server/build-payload.sh --target darwin-arm64|darwin-x64|win32-x64 [--only-wheels]
#
# 可覆盖的环境变量：
#   SRT_PIP_INDEX       pip 索引（默认 aliyun，失败回退 pypi.org）
#   SRT_PLUGIN_WHEEL    srt_plugin 的 wheel 路径（默认 ../srt-plugin/dist/）
#   SRT_PYTHON_URL      整体指定 CPython 包 URL，跳过镜像发现
#   SRT_PYTHON_MIRROR   python-build-standalone 的镜像目录
#   SRT_NPM_REGISTRY    npm 镜像（默认 npmmirror）
#   SRT_CHATBOT_VERSION / SRT_REACT_VERSION
set -euo pipefail

TARGET=""
ONLY_WHEELS=0
VERIFY=0
while [ $# -gt 0 ]; do
  case "$1" in
    --target) TARGET="${2:-}"; shift 2 ;;
    --only-wheels) ONLY_WHEELS=1; shift ;;
    --verify) VERIFY=1; shift ;;
    *) echo "未知参数：$1" >&2; exit 2 ;;
  esac
done

# PIP_PLATFORM 允许多个（对应 pip 的多次 --platform）：从高到低排，优先拿新 wheel。
# 为什么 arm64 要带 macosx_14_0：onnxruntime 1.32.0 的 mac 轮子只有
# cp312-cp312-macosx_14_0_arm64 这一个 tag（见已跑通的运行时里的 WHEEL 文件），
# 只给 11_0 会让 pip 认为「没有可用版本」。
case "$TARGET" in
  darwin-arm64) PS_TRIPLE="aarch64-apple-darwin"; PIP_PLATFORM="macosx_14_0_arm64 macosx_11_0_arm64" ;;
  darwin-x64)   PS_TRIPLE="x86_64-apple-darwin";  PIP_PLATFORM="macosx_13_0_x86_64 macosx_10_15_x86_64" ;;
  win32-x64)    PS_TRIPLE="x86_64-pc-windows-msvc"; PIP_PLATFORM="win_amd64" ;;
  *) echo "用法：build-payload.sh --target darwin-arm64|darwin-x64|win32-x64 [--only-wheels]" >&2; exit 2 ;;
esac

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PAYLOAD="$ROOT/resources/payload/$TARGET"
WHEELS="$PAYLOAD/wheels"
LOCK="$ROOT/server/requirements.lock"
WEBCHAT="$ROOT/resources/webchat"
PYTHON_MIRROR="${SRT_PYTHON_MIRROR:-https://mirror.nju.edu.cn/github-release/astral-sh/python-build-standalone/LatestRelease}"
NPM_REG="${SRT_NPM_REGISTRY:-https://registry.npmmirror.com}"
CHATBOT_VERSION="${SRT_CHATBOT_VERSION:-2.0.0}"
REACT_VERSION="${SRT_REACT_VERSION:-18.3.1}"

log() { printf '  %s\n' "$*"; }

# 自检：用 payload 里的解释器 + --no-index 装一遍，确认闭包自足。
# 必须 --no-deps：锁文件是完整闭包，而 datus-agent 钉的 pyperclip==1.9.0 已从 Pypi 消失
# （锁里是 1.11.0，--no-deps 才不会互斥）。
verify_payload() {
  local py="$PAYLOAD/python/bin/python3" tmp vpy n
  [ -x "$py" ] || { log "自检跳过：$TARGET 的 CPython 在本机跑不了"; return 0; }
  tmp="$(mktemp -d)"
  uv venv --python "$py" "$tmp/venv" >/dev/null 2>&1
  vpy="$tmp/venv/bin/python"
  uv pip install --quiet --python "$vpy" --no-index --no-deps --find-links "$WHEELS" -r "$LOCK"
  uv pip install --quiet --python "$vpy" --no-index --no-deps "$WHEELS"/srt_plugin-*.whl
  n="$("$vpy" -c 'import importlib.metadata as m; print(len(list(m.distributions())))')"
  "$vpy" -c 'import datus, srt_plugin, sys; print("  自检 import ok:", sys.version.split()[0])'
  "$tmp/venv/bin/srt" --help >/dev/null
  "$vpy" -c 'from importlib.metadata import entry_points as e; eps=e(); assert [x for x in eps.select(group="datus.schedulers") if x.name=="srt_cloud"]; assert [x for x in eps.select(group="datus.plugins") if x.name=="srt"]'
  log "自检通过：$n 个包、srt --help 可用、datus.plugins/schedulers 入口点在"
  rm -rf "$tmp"
}

[ -f "$LOCK" ] || { echo "缺 ${LOCK}（依赖闭包的唯一真源）" >&2; exit 1; }
mkdir -p "$WHEELS"

# ---------------------------------------------------------------- wheels
log "1/3 下载 wheel 闭包（$TARGET / ${PIP_PLATFORM}）"
srt_wheel="${SRT_PLUGIN_WHEEL:-$ROOT/../srt-plugin/dist/srt_plugin-0.1.0-py3-none-any.whl}"
[ -f "$srt_wheel" ] || {
  echo "缺 srt_plugin wheel：$srt_wheel" >&2
  echo "先在 srt-plugin 里 uv build：cd ../srt-plugin && uv build --wheel" >&2
  exit 1
}
# datus-agent 0.4.9 不在 PyPI（在 GitHub release 上），pip download 拿不到它：
# 先把 wheel 落到 wheels/，再让 pip 下载锁里除它以外的部分。
agent_wheel="${SRT_AGENT_WHEEL:-}"
if [ -z "${agent_wheel}" ]; then
  for f in "$ROOT/resources/wheels"/datus_agent-*.whl "$ROOT"/../datus-agent/dist/datus_agent-*.whl; do
    [ -f "$f" ] && agent_wheel="$f" && break
  done
fi
if [ -z "${agent_wheel}" ]; then
  agent_url="${SRT_AGENT_WHEEL_URL:-}"
  if [ -z "${agent_url}" ]; then
    agent_url="$(python3 -c "import json,sys;print(json.load(open(sys.argv[1])).get('datusAgentWheel',''))" "$ROOT/resources/agent-pin.json" 2>/dev/null || true)"
  fi
  [ -n "${agent_url}" ] || {
    echo "找不到 datus-agent wheel。三种给法任选一种：" >&2
    echo "  1) SRT_AGENT_WHEEL=/path/to/datus_agent-0.4.9-py3-none-any.whl" >&2
    echo "  2) 放到 resources/wheels/datus_agent-*.whl" >&2
    echo "  3) gh release download v0.4.9 --repo MuziMin0222/datus-agent --dir resources/wheels --pattern 'datus_agent-*.whl'" >&2
    exit 1
  }
  echo "下载 $(basename "$agent_url")"
  curl -sL --fail --max-time 900 -o "$WHEELS/$(basename "$agent_url")" "$agent_url"
  agent_wheel="$WHEELS/$(basename "$agent_url")"
fi
cp -f "$agent_wheel" "$WHEELS/"
cp -f "$srt_wheel" "$WHEELS/"

download_wheels() {
  # 必须钉 --python 3.12：uv run 默认会挑系统里最低的 Python（本机是 3.9），
  # 于是 pip 按 3.9 的 tag 视图解析，onnxruntime/datus-agent 之类直接「没有可用版本」。
  local plat_args=()
  local p
  for p in $PIP_PLATFORM; do plat_args+=(--platform "$p"); done
  grep -v -i '^datus-agent' "$LOCK" > "$PAYLOAD/.lock-nodatus.txt"
  local log="$PAYLOAD/.wheels.log"
  if uv run --python 3.12 --quiet --with pip python -m pip download -d "$WHEELS" \
      --only-binary :all: --no-deps \
      "${plat_args[@]}" --python-version 3.12 --implementation cp \
      -i "$1" -r "$PAYLOAD/.lock-nodatus.txt" > "$log" 2>&1; then
    return 0
  fi
  tail -n 5 "$log"
  return 1
}
# 这两个 wheel 是脚本自己放进去的（不入闭包下载），判断「已下载过」时排除掉
have_wheels() { [ -n "$(ls "$WHEELS" 2>/dev/null | grep -vE 'srt_plugin|datus_agent' || true)" ]; }
if [ "${FORCE_WHEELS:-0}" = "1" ] || ! have_wheels; then
  if ! download_wheels "${SRT_PIP_INDEX:-https://pypi.org/simple/}"; then
    log "pypi.org 失败，回退 aliyun（镜像常滞后，缺版本时会报一长串可用版本）"
    download_wheels "https://mirrors.aliyun.com/pypi/simple/"
  fi
else
  log "wheels 已存在（FORCE_WHEELS=1 可重下）"
fi
cp -f "$LOCK" "$PAYLOAD/requirements.lock"
log "wheels: $(ls "$WHEELS"/*.whl | wc -l | tr -d ' ') 个，$(du -sh "$WHEELS" | cut -f1)"

# ---------------------------------------------------------------- python
if [ "$ONLY_WHEELS" = "1" ]; then
  log "跳过 CPython 与前端（--only-wheels）"
  exit 0
fi

log "2/3 内嵌 CPython（${PS_TRIPLE}）"
if [ -x "$PAYLOAD/python/bin/python3" ] || [ -f "$PAYLOAD/python/python.exe" ]; then
  log "CPython 已存在（FORCE_PYTHON=1 可重下）"
else
  url="${SRT_PYTHON_URL:-}"
  if [ -z "$url" ]; then
    listing="$(curl -sL --max-time 60 "$PYTHON_MIRROR/")" || listing=""
    name="$(printf '%s' "$listing" \
      | grep -oE "cpython-3\.12\.[0-9]+[^\"<>]*${PS_TRIPLE}-install_only\.tar\.gz" \
      | sort -u | tail -1 || true)"
    if [ -n "$name" ]; then
      # 镜像把 + 编码成 %2B
      encoded="${name//+/%2B}"
      url="$PYTHON_MIRROR/$encoded"
    fi
  fi
  [ -n "$url" ] || {
    echo "找不到 ${PS_TRIPLE} 的 CPython 3.12 包；用 SRT_PYTHON_URL 指定" >&2
    echo "镜像目录：$PYTHON_MIRROR/" >&2
    exit 1
  }
  log "下载 $(basename "$url")"
  tmp="$(mktemp -d)"
  curl -L --fail --max-time 900 -o "$tmp/py.tar.gz" "$url"
  rm -rf "$PAYLOAD/python"
  mkdir -p "$PAYLOAD"
  tar -xzf "$tmp/py.tar.gz" -C "$PAYLOAD"
  rm -rf "$tmp"
  [ -d "$PAYLOAD/python" ] || { echo "解包后没有 python/ 目录，检查包结构" >&2; exit 1; }
  log "CPython: $("$PAYLOAD/python/bin/python3" -V 2>/dev/null || echo '（目标平台二进制，本机不可执行）')"
fi

# ---------------------------------------------------------------- webchat
log "3/3 浏览器前端（@datus/web-chatbot $CHATBOT_VERSION + react ${REACT_VERSION}）"
if [ -f "$WEBCHAT/datus-chatbot.umd.js" ]; then
  log "webchat 已存在（FORCE_WEBCHAT=1 可重下）"
else
  tmp="$(mktemp -d)"
  curl -sL --fail --max-time 300 -o "$tmp/chatbot.tgz" "$NPM_REG/@datus/web-chatbot/-/web-chatbot-$CHATBOT_VERSION.tgz"
  curl -sL --fail --max-time 300 -o "$tmp/react.tgz" "$NPM_REG/react/-/react-$REACT_VERSION.tgz"
  mkdir -p "$WEBCHAT"
  tar -xzf "$tmp/chatbot.tgz" -C "$tmp" package/dist
  cp -f "$tmp"/package/dist/* "$WEBCHAT/"
  tar -xzf "$tmp/react.tgz" -C "$tmp" package/umd/react.production.min.js
  cp -f "$tmp/package/umd/react.production.min.js" "$WEBCHAT/"
  rm -rf "$tmp"
fi
[ -f "$WEBCHAT/datus-chatbot.umd.js" ] || { echo "webchat 产物缺失" >&2; exit 1; }
log "webchat: $(ls "$WEBCHAT" | tr '\n' ' ')（$(du -sh "$WEBCHAT" | cut -f1)）"

host="$(uname -s)-$(uname -m)"
case "$host" in
  Darwin-arm64) HOST_TRIPLE="darwin-arm64" ;;
  Darwin-x86_64) HOST_TRIPLE="darwin-x64" ;;
  *) HOST_TRIPLE="" ;;
esac
if [ "$VERIFY" = "1" ] || [ "$HOST_TRIPLE" = "$TARGET" ]; then
  verify_payload
fi

# 只留本次目标的 payload：不然 mac 包里会白塞 456M 的 Windows 运行时
if [ "${SRT_KEEP_PAYLOADS:-0}" != "1" ]; then
  for dir in "$ROOT/resources/payload"/*; do
    [ -d "$dir" ] || continue
    [ "$(basename "$dir")" = "$TARGET" ] && continue
    rm -rf "$dir"
    log "清掉其它平台的 payload：$(basename "$dir")（要保留请设 SRT_KEEP_PAYLOADS=1）"
  done
fi
log "完成：resources/payload/${TARGET}（$(du -sh "$PAYLOAD" | cut -f1)）+ resources/webchat"
