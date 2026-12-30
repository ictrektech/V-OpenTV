# VOS 商店版本不更新的排查与手动发布

本文记录 OpenTV 发版后 VOS 网页/商店迟迟看不到新版本时的排查结论和处置方法，供后续 agent 和发版负责人参考。

## 症状

- `vos-release.yml` 工作流成功，GitHub 上已有公开 tag/Release `v<版本>`，Release 资产包含安装包和 `vos-publish.json`。
- 构建机已把 `amd_YYYYMMDD` / `arm_YYYYMMDD` 镜像 tag 写入飞书发布表。
- 但 VOS App Store 的可用版本仍停留在旧版本，等待超过一个发布周期也没有变化。

## 发布链路

1. 构建机运行 `ictrek.app/scripts/build_image.sh` 构建镜像并写入飞书发布表。
2. `ictrek.app/scripts/update_version.sh` 自增 `VERSION`、提交并推送 `vos-v-opentv-v<版本>` tag。
3. `.github/workflows/vos-release.yml` 打包 pull 安装包、创建 Release，并通过 `request-vos` 附加 `vos-publish.json`。
4. 中央发布器 `ictrektech/vos-publisher` 定时扫描（每小时第 9、39 分钟）读取发布请求，上传安装包、回下载校验 `channel=stable`，再更新商店目录。
5. VOS 网页展示新的可用版本。

前 3 步正常时，卡点通常在第 4 步。

## 根因（2026-12-30 排查结论）

- `ictrektech/vos-publisher` 的 `sources.json` 里还没有 `V-OpenTV` 的绑定（只有 V-Lens、V-Scheduler 等）。
- `discover.py` 会从 VAI 的 `.gitmodules`/gitlinks 自动发现新应用并扩展 `CATALOG`，但只有 discovery 步骤成功执行时才会生效。
- 定时 `schedule` 触发的 `publish.yml` 运行中，`Read VAI main` / `python3 discover.py` 步骤被跳过（`DISCOVER` 未生效），于是扫描只遍历 `sources.json` 中已注册的应用，完全不会处理 `V-OpenTV` 的发布请求。
- 手动 `workflow_dispatch` 以 `mode=deliver` 运行时会走 discovery 并扩展目录，所以可以正常发布。

这个问题属于 `ictrektech/vos-publisher` 仓库的发布器行为，不在 OpenTV 仓库内。OpenTV 侧的 Release 资产、版本号、`vos-publish.json` 和飞书镜像 tag 登记通常都是正常的。

## 立即处置：手动触发 deliver

确认 Release `v<版本>` 已存在后，手动触发发布器（需要对应仓库的 `gh` 权限）：

```bash
gh workflow run publish.yml -R ictrektech/vos-publisher \
  -f mode=deliver \
  -f source=V-OpenTV \
  -f version=0.2.1
```

等待并查看运行结果：

```bash
gh run list -R ictrektech/vos-publisher --workflow publish.yml --limit 5
gh run view <run-id> -R ictrektech/vos-publisher --log | tail -50
```

成功的日志里应出现类似：

```text
Verified stable release and downloaded bytes com.ictrek.v-opentv 0.2.1
Published verified catalog ...
```

随后刷新 VOS 页面即可看到新的可用版本。

## 操作前检查清单

- 公开 Release `v<版本>` 已生成，且资产包含 pull 安装包和 `vos-publish.json`。
- 安装包内的镜像 tag 与飞书发布表中的最新 AMD/ARM 镜像一致。
- 构建机 `~/.feishu.json` 包含 `feishu_app_id`、`feishu_app_secret`、`feishu_spreadsheet_token`（缺 token 时 `package.sh`/`--feishu-only` 会失败）。
- GitHub 仓库 Secrets 已配置 `FEISHU_APP_ID`、`FEISHU_APP_SECRET`、`FEISHU_SPREADSHEET_TOKEN`。

## 长期修复

需要修改 `ictrektech/vos-publisher` 仓库，二选一：

- 修复 `publish.yml` 的定时 `schedule` 路径，让运行定时扫描时也执行 VAI discovery。
- 或在该仓库的 `sources.json` 中正式注册 `V-OpenTV` 绑定。

修复后，用一次正常的 tag 发版验证定时任务能否无需人工触发自动上架新版本。
