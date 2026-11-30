# DataAgent 安装说明（说人话版）

写给第一次装它的人：会用电脑、装过微信和 Chrome，但不想背命令行的同事。

---

## 1. 它是什么

**一句话**：一个能听你说话、帮你在数仓平台上建作业、跑作业、查数据的桌面小助手。

**打个比方**：你有一个实习生，他熟悉 srt-cloud 那个平台的每一个按钮，也懂你的表结构。

- 你说话：「每天凌晨 3 点，把订单表同步到 ods」
- 他干活：「我已经在平台上建好作业流 `ods_order_sync`，每天 3 点跑，第一版跑通了，你看日志」
- 他汇报：「跑成功了，但是数据里 20261127 那天的行数是 0，要不要查一下上游？」

他**不会**偷偷改你的东西：所有真正动平台的步骤，他都会先把「打算做什么」摆给你看，你说「上」他才动。

---

## 2. 装之前，先搞清两个东西

| 东西 | 是什么 | 打个比方 |
| --- | --- | --- |
| **桌面端**（就是你马上要装的这个 App） | 你跟助手说话的那个窗口 | 对讲机 |
| **srt-cloud 平台** | 真正存作业、真正跑作业的地方 | 仓库 |
| **配置仓库**（git 上的一个目录） | 代码化的作业说明书，谁改了都能查 | 货单 |

对讲机里已经**内置**了助手（包括「操作平台」和「数仓建模」两本操作手册），你**不需要**再单独装命令行工具，也不需要 `pip install` 任何东西。

第一次打开时，它会在你电脑上准备一个 Python 环境——**已经随安装包带好了，不用联网下载**，只是把它解压到位（1-2 分钟）。窗口里会显示进度，**别关窗口**，等它显示准备好了再动手。

---

## 3. 装

发布页：<https://github.com/MuziMin0222/datus-desktop/releases/latest>
先看自己是哪种电脑，再下对应那个文件，**别的平台的装不上**。

### ① 苹果电脑（M1/M2/M3/M4 芯片）

1. 下 `DatusDesktop-<版本>-arm64.dmg`
2. 双击，把 **Datus Desktop** 拖进「应用程序」
3. 第一次打开请**右键 →「打开」**。系统说「无法验证开发者」是正常的（我们没买苹果的签名证书），去「系统设置 → 隐私与安全性」，往下滚点「仍要打开」
4. 还不行就在「终端」粘这行再重开：`xattr -dr com.apple.quarantine "/Applications/Datus Desktop.app"`

### ② 苹果电脑（Intel 芯片，2020 年及更早）

下载名字里带 **x64** 的 mac 包（`.dmg` 或 `.zip`），装法同上。

### ③ Windows 电脑

1. 下 `Datus Desktop-<版本>-x64.exe`
2. 双击运行。Windows 会弹「Windows 已保护你的电脑」——点「更多信息」→「仍要运行」（同样因为没买代码签名证书）
3. 安装时可以勾「为所有用户安装」，装完桌面会有图标
4. 首次启动会在后台解开随包的 Python 环境（不需要联网），**别急着关窗口**，等它进度走完

> Windows 的本地模式从 v0.4.11 起才打开，是我们该版本第一次出 Windows 包，属**实验性**：如果启动时报错，把「设置 → 关于」里的日志目录里 `datus-api.log` 发给我们。急着用可以先用 Linux/Mac，或者用「远程模式」连公司已经部署好的服务。

### ④ Linux 电脑（x64）

两种格式，选一种：

| 文件 | 怎么装 | 适合谁 |
| --- | --- | --- |
| `Datus Desktop-<版本>.AppImage` | 下载后 `chmod +x`，双击运行 | 不想装进系统的人 |
| `datus-desktop_<版本>_amd64.deb` | `sudo apt install ./datus-desktop_<版本>_amd64.deb` | Debian/Ubuntu 用户 |

AppImage 首次运行如果报「FUSE 不可用」，装一下 `sudo apt install libfuse2`，或者加 `--appimage-extract-and-run` 参数。

---

## 4. 第一次打开，做三件事

### ① 选工作空间（Workspace）

工作空间 = 你那个**配置仓库**的本地目录（就是里面有 `jobs/`、`flow/` 的那种 git 仓库）。

- 有仓库：先 `git clone` 下来（或者用你平时的方式拿到），然后在 App 里选这个目录。
- 没有仓库：随便建个空文件夹也行，他会自己在里面建 `jobs/`、`flow/`。

选中后，他就是以这个目录为「地盘」干活：写配置文件、读你的作业。

### ② 配模型（Settings → Models）

这是他的「大脑」。没有它他就不会说话。

| 字段 | 填什么 | 举例 |
| --- | --- | --- |
| Name | 随便一个别名 | `ds` |
| Type | 一般选 `openai` | `openai` |
| Model | 模型名 | `deepseek-flash` |
| Base URL | 服务地址，**末尾要带 `/v1`** | `https://api.deepseek.com/v1` |
| API Key | 你的密钥 | `sk-...` |

点保存，它会先**试一次**（发个空对话确认能通），通过了才算配好。

### ③ 配数据源（Settings → Datasources）

这是他能查的库。公司数仓基本都是 StarRocks。

- 如果你之前在命令行跑过 `srt datasource sync`，这里已经有一串数据源了，直接选一个当默认。
- 如果这里空的，把连接信息（host / port / 库名 / 用户名 / 密码）填进去。
- 名字会自动变成英文（比如「测试starrocks」→ `starrocks_80`），**中文名平台不认**，别手动改回去。

---

## 5. 试一句话

在对话框里打（把名字换成你自己的）：

> 先看看平台上有哪些作业流。然后帮我建一个作业流 `ods_order_daily`，每天凌晨 3 点跑，内容是
> `insert into ods.ods_order_daily select * from ods.order_src where dt = '${bizdate}'`，
> 数据源用 starrocks_80，执行环境用 tr-bds。

正常会发生的顺序：

1. 他先列出平台的作业流（证明他连上了）
2. 他会说「我打算建 `ods_order_daily`，cron `0 0 3 * * ?`，作业流会变成已发布」，**等你点头**
3. 你说「建吧」→ 他建好，回报**平台的作业流编号**（比如「作业流 101、作业 407」）
4. 你再说「跑一次」→ 他会真的触发，然后报实例号；过一会儿你问「跑得怎么样」，他会把日志里的关键几行捞给你
5. 不对劲就说「删掉它」→ 他会先确认要删哪个，删之前再跟你确认一次

---

## 6. 他会做什么、不会做什么

**会**：建/改/跑/停/删作业流，读运行日志帮你排错，用平台的表结构回答你的问数（「上个月销量前十的商品」）。

**不会**：

- 不会绕过确认去改平台（你没说「上」，他只是把计划摆着）
- 不会去动你没让他动的作业流
- 不会自己猜密码；没有凭据时他会说「让用户先 `srt login` 一下」，而不是满硬盘翻 token

⚠️ **删作业流是不可恢复的**：作业流删了，里面的作业一起没了，平台的运行历史也查不到了。说「删」之前看一眼编号。

---

## 7. 卡住了看这里

| 你看到的 | 人话翻译 | 怎么办 |
| --- | --- | --- |
| `Runtime installed` 一直转，超过 10 分钟 | 后台在解开随包的 Python 与依赖 | 再等等；实在不动就删掉 `runtime/venv` 重开 App。它不需要网，卡住通常是磁盘慢或被杀软拦了 |
| 说话没反应、窗口一直空着 | 模型没配好 | Settings → Models，点保存看测试是否通过 |
| `No active LLM model configured` | 同上，或者保存时测试没通过 | 检查 Base URL 是不是少了 `/v1`，Key 有没有多余空格 |
| `401 还未授权，不能访问` | 登了平台但没选项目 | 让他重连一次，或命令行 `srt login` 后重开 App |
| `指定运行节点不存在` | 你写的执行环境/节点在平台上被删了 | 问「现在有哪些执行环境」，用新的 id |
| `执行环境下没有可用节点` | 那个环境没挂机器 | 换一个环境（比如 `tr-bds`） |
| `BASH参数校验失败: 执行环境节点id不能为空` | 跑命令行作业必须指定具体机器 | 一起给 `execEnvId` 和 `execEnvNodeId` |
| `SQL 作业要指定数据源` | 他不知道往哪个库跑 | 话里加上数据源名，例如「数据源用 starrocks_80」 |
| `table or view does not exist` | 库名/表名写错了，或者你在别的库里 | 让他先 `SHOW DATABASES` / `SHOW TABLES` 对一下 |
| 说好的作业流平台上看不到 | 大概率是没发布（cron 空 = 不发布） | 问「这个作业流是 PUBLISHED 还是 UN_PUBLISHED」，没有 cron 就补一个 |

---

## 8. 不想要了

1. 退出 App
2. 把 **DatusDesktop** 从「应用程序」拖到废纸篓
3. 想连缓存一起清：删掉 `~/Library/Application Support/DatusDesktop`（里面有它下载的 Python 环境和日志）

你的作业在平台上，不会因为卸载 App 消失；配置仓库里的文件也不会动。

---

## 9. 在你的 AI 工作台里用它（Claude Code / Qoder / OpenCode / Cursor / Trae / DSH）

桌面端是「一个盒子」，你也可以**不开盒子**，把同一套能力装进你平时写代码的 AI 工具里。

要做两件事（顺序别反）：

| 件东西 | 为什么 | 谁来装 |
| --- | --- | --- |
| **srt 命令**（执行体） | 真正跟平台说话的，唯一能写平台的东西 | 你装一次 |
| **两个 skill**（说明书） | 告诉 AI「怎么建作业、怎么建模」 | 一条命令装进各自的目录 |

### 第一步：装 srt 命令

```bash
# 内网机器：直接用安装包（3 分钟，自带 Python 与依赖，装到 /opt/srt）
sudo ./srt-appliance-0.1.0.run

# 任意机器只要 Python 3.10+：从仓库装（开发/试用用这个）
uv tool install --editable /path/to/srt-plugin
```

装完自检（**必须能看到路径，不然 skill 会提示你**）：

```bash
srt --version              # 打印版本
which srt                  # 有输出（Windows 用 where srt）
srt skill status           # 看每个工具里装的是不是最新
```

### 第二步：把 skill 装进你的工具

```bash
srt skill install --for dsh       # DeepSeek Harness
srt skill install --for claude    # Claude Code
srt skill install --for qoder     # Qoder CLI
srt skill install --for opencode  # OpenCode
srt skill install --for cursor    # Cursor
srt skill install --for trae      # Trae（只有 GUI）
srt skill install --for zcode     # ZCode
srt skill install --for datus     # Datus CLI
```

一次装全部也行：`for h in dsh claude qoder opencode cursor trae zcode datus; do srt skill install --for $h; done`

| 工具 | skill 落在哪 | 启动时要注意 |
| --- | --- | --- |
| DeepSeek Harness | `~/.dsh/skills/` | 无（默认就能跑 bash） |
| Claude Code | `~/.claude/skills/` | `claude --allowedTools "Bash(srt *)"` 否则每条命令都要你点同意 |
| Qoder CLI | `~/.qoder/skills/` | `--permission-mode bypass_permissions`。**别用 `dont_ask`**，那个是「不问、直接拒绝」，你会看到 `This action needs approval` 一条都跑不起来 |
| OpenCode | `~/.config/opencode/skills/` | 在工作空间放一个 `opencode.json`（见下），否则它拒绝读写工作目录外的东西 |
| Cursor | `~/.cursor/skills/`（也可以放仓库里 `.cursor/skills/`） | GUI 里用，无 CLI 参数 |
| Trae | `~/.trae/skills/` | 只有 GUI，没法脚本化 |
| ZCode | `~/.zcode/skills/` | 要先 `zcode login`，否则报 `Client signing requires an API Key` |
| Datus CLI | `~/.datus/skills/` | 装完 `datus plugin enable srt` |

OpenCode 的 `opencode.json`（放在你的配置仓库根目录）：

```json
{
  "$schema": "https://opencode.ai/config.json",
  "permission": { "bash": "allow", "edit": "allow", "webfetch": "allow", "external_directory": "allow" }
}
```

### 第三步：给它一张门票

AI 工具第一次跑 `srt` 会发现「没有凭据」，这时候你手动做一次（**别让 AI 去翻你的 token 文件**）：

```bash
cd /path/to/你的配置仓库          # 桌面端选过的那个目录就行
srt init --url http://<平台地址>:8082 --project-id <项目id> --exec-env-id 24 --exec-node-id 19
srt login                        # 输账号密码，成功会打印「已绑定项目 xxxx」
srt context                      # 看到「项目 / 数据源」就算通了
```

之后回到你的 AI 工具里说：「用 srt 帮我看看平台上有哪些作业流」，它就会动起来。

### 桌面端 vs 这些工具，差在哪

| | 桌面端 | Claude Code / Qoder / OpenCode… |
| --- | --- | --- |
| 需要装 srt 命令 | 不用（内置） | 要 |
| 凭据 | App 里配一次 | `srt init` + `srt login` |
| 动平台前的确认 | 对话里问一句 | 命令必须带 `--confirm`，不带直接退出码 2（**更硬**） |
| 还能干别的吗 | 只会数仓与平台 | 顺便能改代码、跑测试、提 PR |
| 模型用谁 | 你在设置里配 | 各工具自己的账号 |

**建议**：日常建作业、问数用桌面端（省事）；写代码、批量改配置、接 CI 用这些 CLI 工具（能自动化，闸门更硬）。

### 会踩的三个坑

1. **skill 装了旧版**：改了 skill 之后要重装，`srt skill status` 里显示 `stale` 就说明是旧的，再跑一次 `srt skill install --for <harness>`。
2. **OpenCode 的 shell 是 zsh**：让它写脚本时别用 `status` 当变量名（zsh 里 `status` 是只读的），会报 `status: read-only variable`。
3. **别让它抠 token**：`srt whoami` 报没有凭据时，正常做法是你自己 `srt login`；如果 AI 想去翻 `$SRT_HOME/token.json`，打断它。

---

## 10. 附：想用命令行的人

桌面端只是「对讲机」。平台侧的一切也能纯命令行做（适合塞进 CI 或者脚本里）：

```bash
srt init --url http://<平台地址>:8082 --project-id <项目id> --exec-env-id 24 --exec-node-id 19
srt login                      # 账号密码，成功会打印绑定的项目
srt context                    # 我在哪个项目、有多少数据源
srt validate && srt plan        # 只算差异，不动平台
srt apply <planId> --confirm    # 真正落地（必须带 --confirm）
srt run <作业流名> --confirm     # 跑一次
srt instances get <实例id>      # 看日志
srt delete --workflow <id> --confirm-delete
```

命令行的闸门比桌面端更硬：不带 `--confirm` / `--confirm-delete` 一律退出码 2，一个写请求都不发。
