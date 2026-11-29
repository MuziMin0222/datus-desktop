# Datus Desktop v0.4.11

桌面端第 5 个可用版本。这一版把 **srt-cloud 调度**做进了 App 里：装完就能在对话里建作业、跑作业、看日志。

## 装

详细步骤看仓库里的 [安装说明-ELI5.md](https://github.com/MuziMin0222/datus-desktop/blob/main/docs/安装说明-ELI5.md)（说人话版，第一次装也能跟上）。

- Apple 芯片 Mac：下载 `DatusDesktop-0.4.11-arm64.dmg`，拖进「应用程序」，右键 →「打开」放行。
- 无需另装 Python、无需 `pip install`、无需 `datus plugin enable`。

## 这一版有什么

- **内置 srt 插件**：`resources/wheels/srt_plugin-0.1.0-py3-none-any.whl` 随包走，启动时装进后端 venv，由 `datus.plugins` entry point 自动发现。
- **预置调度节点 `srt_etl`**：`writeConfig` 会把 `agent.agentic_nodes.srt_etl` 写进 agent 配置（`node_class: configurable`、`source: {plugin: srt, agent: srt_etl}`、`runtime_config.root` = 你选的工作空间）。你在对话里说「建个每天 3 点的作业流」，它就走这个节点。
- **11 个平台工具**：`submit_sql_job` / `submit_job_cmd` / `update_job` / `trigger_job` / `list_jobs` / `get_job` / `list_job_runs` / `get_run_log` / `pause_job` / `resume_job` / `delete_job`。
- **后端升到 datus-agent 0.4.9**（`resources/agent-pin.json` 同步改版本与 wheel URL）。
- 随包附带三个 skill：`srt-platform`（平台操作）、`srt_cloud-workflow`（调度节点强制注入名）、`data-warehouse-modeling`（数仓建模）。

## 实测过的路径

- Apple 芯片 Mac，干净机器：首次启动装后端 → 对话建 SQL 作业流 → 触发 → 实例 `SUCCESS` → 读日志 → 删作业流，无残留。
- 后端 0.4.6 与 0.4.9 都验过插件识别（`list_configurable_agents` → `['srt_etl']`，11 个工具）。

## 已知限制

- **Windows 本地模式是本次首次放开**（`localModeSupported` 之前对 win32 直接返回 false），属实验性：启动、建作业都未在真机 Windows 上完整跑过；出问题请把 `%APPDATA%/Datus Desktop/logs/datus-api.log` 带上。
- macOS 只出了 Apple 芯片（arm64）。Intel Mac 需要 `--x64` 另出产物。
- App 未做 Apple 公证（`notarize: false`），首次打开需要手动放行。
- 对话里删作业流是**直接删、不可恢复**（作业流会连带删掉里面的作业）。删之前先让它 `get_job` 报一遍编号。
- SQL 作业要显式给数据源（`conn_id` 或 `datasource_id`），桌面端暂时没有数据源下拉。
