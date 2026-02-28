# 阿里云上线指南（ECS + RDS + Docker + Caddy）

这份文档是你当前项目的**可执行上线路径**。目标是：  
你完成少数关键步骤后，外部用户通过域名即可访问平台。

---

## 0. 架构说明（当前推荐）

- 计算：阿里云 `ECS`
- 数据库：阿里云 `RDS PostgreSQL`
- 应用容器：`Docker Compose`（`app` + `caddy`）
- HTTPS：`Caddy` 自动证书
- 文件存储：当前先用容器卷（后续可迁移 OSS）

你仓库里已经提供：

- `deploy/aliyun/docker-compose.prod.yml`
- `deploy/aliyun/Caddyfile`
- `deploy/aliyun/deploy.sh`
- `deploy/aliyun/backup-db.sh`
- `.env.production.example`

---

## 1. 你需要先做的关键步骤（必须）

### 1) 购买并准备阿里云资源

- ECS（建议 `2C4G` 起步，生产建议 `4C8G`）
- RDS PostgreSQL（与 ECS 同地域、同 VPC）
- 域名（如果部署在中国大陆 ECS，域名需完成 ICP 备案）

### 2) 配置网络与安全组

ECS 安全组入站建议：

- `22`（仅你的办公出口 IP）
- `80`
- `443`

RDS 白名单建议：

- 仅放行 ECS 内网地址（不要放 0.0.0.0/0）

### 3) 域名解析

- 在 DNS 把你的域名 `A` 记录指向 ECS 公网 IP

---

## 2. 服务器执行步骤（你或运维执行）

登录 ECS 后：

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl git
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER
newgrp docker
```

获取代码并配置环境：

```bash
git clone <你的仓库地址>
cd biomedical_finance_platform
cp .env.production.example .env.production
```

编辑 `.env.production`，至少填这些：

- `DATABASE_URL`（RDS 连接串）
- `ADMIN_API_KEY`
- `SITE_ADDRESS`（你的域名，例如 `app.example.com`）
- `CADDY_EMAIL`
- 各模型/API Key（按你实际使用填写）

首次建议先备份（即便空库也建议走流程）：

```bash
chmod +x deploy/aliyun/*.sh
./deploy/aliyun/backup-db.sh
```

部署：

```bash
./deploy/aliyun/deploy.sh
```

查看状态：

```bash
docker compose --env-file .env.production -f deploy/aliyun/docker-compose.prod.yml ps
```

### 2.1 Windows 一键发布（本地改完直接上线）

如果你在 Windows 本地开发，可以用项目内脚本一键完成：

- 本地 `check/build`
- `git add/commit/push`
- 打包上传到 ECS
- 远端自动执行 `deploy.sh`

先做一次配置（仅首次）：

```powershell
cd D:\trac_project\biomedical_finance_platform
copy deploy\aliyun\release.config.example.json deploy\aliyun\release.config.json
```

编辑 `deploy/aliyun/release.config.json`，填写：

- `serverHost`：ECS 公网 IP
- `serverUser`：一般 `root`
- `pemPath`：你的 pem 文件绝对路径
- `remoteDir`：一般 `/opt/biomedical_finance_platform`
- `branch`：一般 `master`

然后每次发布只需要：

```powershell
cd D:\trac_project\biomedical_finance_platform
powershell -ExecutionPolicy Bypass -File .\deploy\aliyun\one-click-release.ps1 -Message "release: xxxx"
```

可选参数：

- `-NoDeploy`：只提交推送，不部署到 ECS
- `-SkipCheck`：跳过 `pnpm check`
- `-SkipBuild`：跳过 `pnpm build`
- `-SkipPush`：不执行 `git push`（GitHub 网络异常时可本地直传部署）

---

## 3. 验收清单（外部可访问）

域名验收：

- 打开 `https://你的域名`
- 可进入首页
- 可正常走登录/主要业务流程

接口验收：

```bash
curl -I https://你的域名/api/v1/health
```

数据库验收：

- 后台能读写参数
- 提交参数后能在审核页看到

---

## 4. 版本迭代怎么稳健

建议固定发布节奏（例如每周一次）并执行这条流水线：

1. 开发环境完成功能 + `pnpm check && pnpm build && pnpm smoke`
2. 生产发布前执行 `./deploy/aliyun/backup-db.sh`
3. 发布执行 `./deploy/aliyun/deploy.sh`
4. 发布后做 10 分钟冒烟回归（核心路径）
5. 记录版本号、迁移号、发布时间、回滚点

强约束建议（后续可继续完善）：

- 数据库变更必须走 migration
- 每次发布前必须有可用备份
- 参数模型字段变更必须补齐前后端契约

---

## 5. 回滚建议（务实版）

如果新版本异常：

1. 先恢复上一版代码并重新执行 `./deploy/aliyun/deploy.sh`
2. 若涉及数据错误，使用 RDS 快照或 `pg_restore` 回滚
3. 在问题复盘前冻结新发布

---

## 6. 常见问题

### 证书没签发成功

- 大概率是域名未解析到 ECS 或 80/443 未放行

### 应用起不来

- 先看容器日志：

```bash
docker compose --env-file .env.production -f deploy/aliyun/docker-compose.prod.yml logs -f app
```

### 数据库连不上

- 检查 `DATABASE_URL`
- 检查 RDS 白名单是否放通 ECS
