# ictrek.app

V-OpenTV（OpenTV）的 VOS 交付定义。应用 ID `com.ictrek.v-opentv`，仓库 `ictrektech/V-OpenTV`。

## 目录

| 路径 | 用途 |
| --- | --- |
| `VERSION` | 发布版本，纯 semver（应用显示名 V-OpenTV） |
| `src/manifest.yml` | 应用清单：ID、名称、架构、profiles、OAuth2 客户端、存储目录、V-Scheduler 应用依赖 |
| `src/configs.yml` | VOS 安装表单字段 |
| `src/routers.yml` | 门户侧边栏入口 |
| `src/docker-compose.yml` | AMD64 / ARM64 两套 CPU profile、Traefik 路由、`vos_default` 网络 |
| `src/v-opentv/entrypoint.sh` | 容器入口；按 `VOS_MODE` 区分 VOS 与本地模式 |
| `src/v-opentv/base-path` | 门户应用前缀 `/app/com.ictrek.v-opentv` |
| `src/icon.svg` / `src/icon.png` | 应用图标（256×256 PNG） |
| `scripts/update_version.sh` | 发布入口：自增版本、提交、打触发 tag、推送 |
| `scripts/package.sh` | 从飞书发布表读取最新镜像 tag，生成 pull 模式安装包 `dist/v_opentv_<版本>_pull.tar` |
| `scripts/build_image.sh` | 在对应架构的构建机上构建并推送单架构镜像，push 后把 tag 写入飞书发布表 |
| `dist/` | 构建产物，不提交 |

## 版本与发布

镜像 tag 与发布版本解耦：构建机产出 `amd_YYYYMMDD` / `arm_YYYYMMDD` 日期 tag 并写入飞书发布表，打包时取每列最新 tag 拼接 `仓库:tag`。

```bash
./ictrek.app/scripts/update_version.sh patch   # 0.1.0 -> 0.1.1
./ictrek.app/scripts/update_version.sh minor
./ictrek.app/scripts/update_version.sh major
```

脚本会自增 `VERSION`、只提交该文件、创建 `vos-v-opentv-v<版本>` 触发 tag，并推送分支和 tag。之后的流程由 `.github/workflows/vos-release.yml` 完成：

1. 校验 tag 版本与 `VERSION` 一致；
2. `package.sh` 从飞书发布表读取 `v-opentv` 列最新镜像 tag，渲染 compose 与清单，生成 pull 模式安装包；
3. 创建公开 tag/Release `v<版本>` 并上传安装包（脚本会自动避开已被占用的 tag）；
4. 把安装包推送到 VOS App Store（缺少凭据会导致商店任务失败）。

CI 不构建镜像；发布前必须先在构建机上跑 `build_image.sh` 并确认飞书写入成功。

## 手动构建镜像

两种架构各构建一次，必须在对应架构的原生机器上运行：

```bash
# AMD64 机器
./ictrek.app/scripts/build_image.sh            # 或显式 --target amd

# ARM64 机器
./ictrek.app/scripts/build_image.sh --target arm
```

镜像 tag 自动生成为 `amd_YYYYMMDD`（ARM 为 `arm_YYYYMMDD`）；同日重复构建不会覆盖已有 tag，会自动顺延为 `_2`、`_3`。push 成功后自动把 tag 写进飞书发布表（`v-opentv` 列不存在时会自动创建，缺失的日期行会插到数据区顶部）。构建机需要 `~/.feishu.json`（字段 `feishu_app_id` / `feishu_app_secret`）。

常用选项：`--no-push` 只构建不推送、`--no-feishu` 跳过飞书写入、`--dry-run` 只打印计划、`--sheet` 覆盖目标 sheet、`--tag` / `--suffix` 自定义 tag、`--feishu-only` 补登已有 tag。

脚本会拒绝在错误架构的机器上运行，构建后校验 `docker image inspect` 的 Architecture，并试运行一次导入 `server/index.ts`。

## 本地校验打包

没有飞书凭据时可用镜像覆盖变量直接生成安装包：

```bash
V_OPENTV_PACKAGE_AMD_IMAGE=registry.example/ictrek/v-opentv:amd_20261228 \
V_OPENTV_PACKAGE_ARM_IMAGE=registry.example/ictrek/v-opentv:arm_20261228 \
PACKAGE_VERSION=0.1.0 ./ictrek.app/scripts/package.sh
```

## 本地启动不受影响

`VOS_MODE` 是唯一的模式开关，默认 `false`：

| 部署方式 | VOS_MODE | 行为 |
| --- | --- | --- |
| 仓库根 `npm run dev` | `false` | 服务端 + Vite 开发服务器，独立端口，开发用 |
| `VOS_MODE=false` 容器 | `false` | 等价于镜像默认启动命令，单进程监听 41730 |
| VOS 安装包 | `true` | 走 `/data` 持久化、`vos_default` 网络、Traefik 路由与 `/app/com.ictrek.v-opentv` 前缀 |

入口脚本在 `VOS_MODE=false` 时等价于镜像 CMD；VOS 模式下服务端监听 `0.0.0.0`、信任平台网关转发头、允许同源门户 iframe 嵌入，并输出带应用前缀的资源 URL。

## 发布流程需要的仓库配置

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `FEISHU_APP_ID` / `FEISHU_APP_SECRET` | Secret | 飞书应用凭据，打包时读取发布表 |
| `FEISHU_SPREADSHEET_TOKEN` | Secret（必填） | 飞书发布表 spreadsheet token |

商店上架不需要在应用仓库配置任何商店 Secret，统一由 `ictrektech/vos-publisher` 中央发布器持有商店凭据。

## 鉴权与多用户隔离

- 前端通过 VOS 注入的 `window.vos_platform.api.v1000.oauth2` 执行 PKCE 获取 access token，并在 API 请求头携带 `Authorization: Bearer`。
- 后端每次请求向 `VOS_OIDC_USERINFO_URL`（默认 `http://172.17.0.1:8105/v1000/oauth2/userinfo`，也可由 `VOS_HOST_GW_IP` / `VOS_API_GW_PORT_INTERNAL` 推导）校验令牌；缺失或无效返回 401。
- 媒体、SSE 与下载 URL 使用短时 `token` 查询参数鉴权（仅 GET/HEAD 接受查询令牌，写操作必须带 Bearer 头）。
- 工程归属记录在 `/data/projects/.vos-owners.json`；工程、资产、草稿、素材、remake 库与互动故事按 VOS 用户隔离。
- 语言默认跟随 VOS 门户（优先 `window.vos_platform.getState()` + `locale-change` 事件，旧门户用同源 localStorage 兜底），语言下拉里该项显示为“跟随 VOS”；用户手动选具体语言后以用户选择为准，选回“跟随 VOS”即恢复联动（刷新后仍保持跟随）。
- 前端在 store 初始化前先通过 VOS Fastpath 获取 token（有超时兜底），避免首批请求无 token 401。
- 本地模式（`VOS_MODE=false`）固定使用本机目录，行为与上游 OpenTV 单用户版一致。
- 模型提供方配置、API Key、用户偏好设置、自定义模板与自定义技能登记同样按账号隔离，存储在各账号独立的配置目录中。

## 界面语言

支持 `zh-CN`、`zh-TW`、`en-US`、`ja-JP`、`ko-KR`、`fr-FR`、`ru-RU` 七种界面语言（与 VOS 门户语言对齐）。默认四语言字典随主包加载；`zh-TW`、`fr-FR`、`ru-RU` 字典按语言拆成懒加载 chunk，只在选中或 VOS 切到该语言时加载，不影响默认四语言的启动体积。新增语言的次要错误提示等未翻译文案会回退英文。

## V-Scheduler 依赖

`src/manifest.yml` 声明了 `dependencies.apps`：`com.ictrek.v-scheduler`（`version: "*"`，`optional: false`）。商店用 Rust semver 解析版本范围，不支持 `"latest"`；`"*"` 匹配任意已发布版本，安装 V-OpenTV 时会一并要求 V-Scheduler。服务端通过 `V_SCHEDULER_URL`（默认 `http://v-scheduler:8080`）和当前 VOS 用户令牌访问其模型目录与推理接口。

## 中央发布器上架 VOS App Store

采用 VAI 官方模板：工作流打包 pull 安装包、创建公开 tag/Release `v<版本>` 后，`appstore` 任务通过 `request-vos` 在 Release 上附加 `vos-publish.json`（含包 sha256 摘要）作为发布请求；中央发布器 `ictrektech/vos-publisher` 定时扫描（每小时第 9、39 分钟）并用 Console PAT 上传安装包、回下载校验（`channel=stable`）。不使用 SSH 隧道，也不使用 `APP_STORE` / `APPSTORE_IP` / `APPSTORE_TOKEN`。发布成功但商店不显示新版本时的排查与手动发布方法见 [VOS 商店版本不更新的排查与手动发布](../docs/vos-publisher-release.md)。
