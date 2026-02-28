# 生物医药智能平台 - 生产环境部署文档

**版本**: 2.0.0  
**最后更新**: 2026-02-20

---

## 目录

1. [系统要求](#系统要求)
2. [环境准备](#环境准备)
3. [配置说明](#配置说明)
4. [部署步骤](#部署步骤)
5. [服务管理](#服务管理)
6. [备份与恢复](#备份与恢复)
7. [监控与日志](#监控与日志)
8. [故障排查](#故障排查)
9. [安全加固](#安全加固)

---

## 系统要求

### 硬件要求

| 组件 | 最低配置 | 推荐配置   |
| ---- | -------- | ---------- |
| CPU  | 4核      | 8核+       |
| 内存 | 8GB      | 16GB+      |
| 磁盘 | 50GB     | 100GB+ SSD |
| 网络 | 100Mbps  | 1Gbps+     |

### 软件要求

- Docker 20.10+
- Docker Compose 2.0+
- 操作系统: Linux (推荐 Ubuntu 20.04+ / CentOS 8+) 或 Windows 10+/Server 2019+

---

## 环境准备

### 1. 安装 Docker 和 Docker Compose

**Ubuntu/Debian**:

```bash
# 更新包索引
sudo apt-get update

# 安装依赖
sudo apt-get install -y ca-certificates curl gnupg lsb-release

# 添加 Docker GPG 密钥
sudo mkdir -p /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg

# 添加 Docker 仓库
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu $(lsb_release -cs) stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

# 安装 Docker
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin

# 启动 Docker
sudo systemctl start docker
sudo systemctl enable docker
```

**CentOS/RHEL**:

```bash
# 安装 Docker
sudo yum install -y yum-utils
sudo yum-config-manager --add-repo https://download.docker.com/linux/centos/docker-ce.repo
sudo yum install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin

# 启动 Docker
sudo systemctl start docker
sudo systemctl enable docker
```

**Windows**:

```powershell
# 使用 Chocolatey 安装
choco install docker-desktop

# 或下载 Docker Desktop 安装包
# https://www.docker.com/products/docker-desktop/
```

### 2. 创建部署目录

```bash
# 创建项目目录
sudo mkdir -p /opt/bioplatform
cd /opt/bioplatform

# 设置权限
sudo chown -R $USER:$USER /opt/bioplatform
```

### 3. 克隆或上传项目代码

```bash
# 如果使用 Git
git clone <repository-url> /opt/bioplatform
cd /opt/bioplatform

# 或直接上传项目文件
```

---

## 配置说明

### 1. 环境变量配置

复制环境变量示例文件并修改：

```bash
cd /opt/bioplatform
cp .env.production .env
```

编辑 `.env` 文件，配置以下关键参数：

```env
# 数据库配置
DATABASE_URL=postgresql://bioval_user:your_secure_password@db:5432/bioval?schema=public&connection_limit=20&pool_timeout=10

# Redis配置
REDIS_URL=redis://redis:6379

# JWT密钥（生产环境必须修改！）
JWT_SECRET=your_secure_jwt_secret_key_change_in_production

# 管理员API密钥（生产环境必须修改！）
ADMIN_API_KEY=your_secure_admin_api_key_change_in_production

# AI模型配置
OPENAI_API_KEY=your_openai_api_key
QWEN_API_KEY=your_qwen_api_key
BOCHA_API_KEY=your_bocha_api_key
```

### 2. 安全配置检查清单

- [ ] 修改所有默认密码
- [ ] 生成强JWT密钥（至少32字符）
- [ ] 生成强管理员API密钥
- [ ] 配置Redis密码
- [ ] 配置数据库强密码
- [ ] 准备SSL证书（生产环境）
- [ ] 配置防火墙规则

---

## 部署步骤

### 1. 首次部署

```bash
cd /opt/bioplatform

# 1. 构建所有服务
docker compose -f docker/docker-compose.prod.yml build

# 2. 启动数据库和Redis
docker compose -f docker/docker-compose.prod.yml up -d db redis

# 3. 等待数据库就绪
echo "等待数据库启动..."
sleep 30

# 4. 启动主应用和微服务
docker compose -f docker/docker-compose.prod.yml up -d main-app wechat-crawler company-analysis biotech-agent

# 5. 等待应用就绪
echo "等待应用启动..."
sleep 30

# 6. 启动Nginx
docker compose -f docker/docker-compose.prod.yml up -d nginx

# 7. 查看服务状态
docker compose -f docker/docker-compose.prod.yml ps

# 8. 查看日志
docker compose -f docker/docker-compose.prod.yml logs -f
```

### 2. 验证部署

```bash
# 检查所有容器状态
docker compose -f docker/docker-compose.prod.yml ps

# 检查健康检查端点
curl http://localhost/health
curl http://localhost:3000/health
curl http://localhost:8001/health
curl http://localhost:8002/health
curl http://localhost:8003/health

# 访问应用
# 浏览器打开: http://your-server-ip
```

### 3. 更新部署

```bash
cd /opt/bioplatform

# 1. 拉取最新代码
git pull origin main

# 2. 停止旧服务（保留数据卷）
docker compose -f docker/docker-compose.prod.yml down

# 3. 重新构建并启动
docker compose -f docker/docker-compose.prod.yml up -d --build

# 4. 查看状态
docker compose -f docker/docker-compose.prod.yml ps

# 5. 查看日志
docker compose -f docker/docker-compose.prod.yml logs -f --tail=100
```

---

## 服务管理

### 启动/停止服务

```bash
cd /opt/bioplatform

# 启动所有服务
docker compose -f docker/docker-compose.prod.yml up -d

# 停止所有服务
docker compose -f docker/docker-compose.prod.yml down

# 重启所有服务
docker compose -f docker/docker-compose.prod.yml restart

# 启动特定服务
docker compose -f docker/docker-compose.prod.yml up -d <service-name>

# 停止特定服务
docker compose -f docker/docker-compose.prod.yml stop <service-name>

# 重启特定服务
docker compose -f docker/docker-compose.prod.yml restart <service-name>
```

### 查看日志

```bash
cd /opt/bioplatform

# 查看所有服务日志
docker compose -f docker/docker-compose.prod.yml logs -f

# 查看特定服务日志
docker compose -f docker/docker-compose.prod.yml logs -f <service-name>

# 查看最后100行日志
docker compose -f docker/docker-compose.prod.yml logs --tail=100 <service-name>

# 查看特定时间之后的日志
docker compose -f docker/docker-compose.prod.yml logs --since=2026-02-20T00:00:00
```

### 进入容器

```bash
# 进入数据库容器
docker exec -it bioplatform-db psql -U bioval_user -d bioval

# 进入Redis容器
docker exec -it bioplatform-redis redis-cli

# 进入主应用容器
docker exec -it bioplatform-main sh

# 进入Nginx容器
docker exec -it bioplatform-nginx sh
```

---

## 备份与恢复

### 数据库备份

#### 自动备份（推荐）

备份脚本已包含在 `docker/backup-db.sh`

1. 创建定时备份任务（Cron）：

```bash
# 编辑 crontab
sudo crontab -e

# 添加每天凌晨2点备份
0 2 * * * cd /opt/bioplatform && docker compose -f docker/docker-compose.prod.yml exec db /backup/backup-db.sh >> /var/log/bioplatform-backup.log 2>&1
```

#### 手动备份

```bash
cd /opt/bioplatform

# 执行备份脚本
docker compose -f docker/docker-compose.prod.yml exec db /backup/backup-db.sh

# 或直接使用 pg_dump
docker exec -t bioplatform-db pg_dump -U bioval_user -d bioval -Fc > backup_$(date +%Y%m%d_%H%M%S).dump
```

### 数据库恢复

```bash
cd /opt/bioplatform

# 1. 停止应用服务
docker compose -f docker/docker-compose.prod.yml stop main-app wechat-crawler company-analysis biotech-agent nginx

# 2. 恢复数据库
docker exec -i bioplatform-db pg_restore -U bioval_user -d bioval -c < /path/to/your/backup.dump

# 3. 重新启动服务
docker compose -f docker/docker-compose.prod.yml up -d
```

### 文件备份

```bash
cd /opt/bioplatform

# 备份上传文件
tar -czf uploads_backup_$(date +%Y%m%d).tar.gz uploads/

# 备份日志文件
tar -czf logs_backup_$(date +%Y%m%d).tar.gz logs/

# 备份Docker数据卷
# 需要时参考 Docker 文档
```

---

## 监控与日志

### 服务健康检查

所有服务都提供健康检查端点：

```bash
# Nginx
curl http://localhost/health

# 主应用
curl http://localhost:3000/health

# 微服务
curl http://localhost:8001/health
curl http://localhost:8002/health
curl http://localhost:8003/health

# 数据库
docker exec -t bioplatform-db pg_isready -U bioval_user -d bioval

# Redis
docker exec -t bioplatform-redis redis-cli ping
```

### 指标端点

```bash
# 主应用指标
curl http://localhost:3000/metrics

# 微服务指标
curl http://localhost:8001/metrics
curl http://localhost:8002/metrics
curl http://localhost:8003/metrics
```

### 日志位置

| 服务   | 容器内路径     | 主机路径      |
| ------ | -------------- | ------------- |
| Nginx  | /var/log/nginx | ./logs/nginx  |
| 主应用 | /app/logs      | ./logs        |
| 数据库 | PostgreSQL日志 | Docker Volume |
| Redis  | Redis日志      | Docker Volume |

---

## 故障排查

### 常见问题

#### 1. 容器无法启动

```bash
# 检查容器状态
docker compose -f docker/docker-compose.prod.yml ps

# 查看具体日志
docker compose -f docker/docker-compose.prod.yml logs <service-name>

# 检查端口占用
netstat -tulpn | grep -E ':(80|443|3000|55432|56379|8001|8002|8003)'
```

#### 2. 数据库连接失败

```bash
# 检查数据库容器状态
docker compose -f docker/docker-compose.prod.yml ps db

# 检查数据库日志
docker compose -f docker/docker-compose.prod.yml logs db

# 测试数据库连接
docker exec -it bioplatform-db psql -U bioval_user -d bioval
```

#### 3. 微服务无法访问

```bash
# 检查微服务容器状态
docker compose -f docker/docker-compose.prod.yml ps

# 检查微服务日志
docker compose -f docker/docker-compose.prod.yml logs <microservice-name>

# 测试健康检查
curl http://localhost:8001/health
```

#### 4. Nginx 502 Bad Gateway

```bash
# 检查后端服务是否运行
docker compose -f docker/docker-compose.prod.yml ps main-app

# 检查Nginx配置
docker exec -it bioplatform-nginx nginx -t

# 检查Nginx错误日志
docker compose -f docker/docker-compose.prod.yml logs nginx

# 重启Nginx
docker compose -f docker/docker-compose.prod.yml restart nginx
```

### 紧急恢复流程

1. **停止所有服务**

   ```bash
   docker compose -f docker/docker-compose.prod.yml down
   ```

2. **从备份恢复数据库**

   ```bash
   # 参考备份与恢复章节
   ```

3. **检查配置文件**

   ```bash
   # 检查 .env 文件
   cat /opt/bioplatform/.env

   # 检查 docker-compose.prod.yml
   cat /opt/bioplatform/docker/docker-compose.prod.yml
   ```

4. **逐个启动服务验证**

   ```bash
   # 先启动数据库和Redis
   docker compose -f docker/docker-compose.prod.yml up -d db redis

   # 等待就绪后启动主应用
   docker compose -f docker/docker-compose.prod.yml up -d main-app

   # 验证后启动其他服务
   docker compose -f docker/docker-compose.prod.yml up -d
   ```

---

## 安全加固

### 1. 系统安全

```bash
# 配置防火墙（UFW示例）
sudo ufw enable
sudo ufw allow 22/tcp    # SSH
sudo ufw allow 80/tcp    # HTTP
sudo ufw allow 443/tcp   # HTTPS
sudo ufw status

# 禁用不必要的端口
# 生产环境不应该直接暴露 3000、8001-8003、55432、56379
```

### 2. Docker安全

```bash
# 不要以root用户运行Docker
# 使用非root用户

# 定期更新Docker镜像
docker compose -f docker/docker-compose.prod.yml pull

# 使用官方基础镜像
# 避免使用latest标签，使用具体版本
```

### 3. 应用安全

- [ ] 启用HTTPS（生产环境必须）
- [ ] 配置CSP内容安全策略
- [ ] 定期轮换API密钥
- [ ] 配置JWT过期时间
- [ ] 启用认证（AUTH_REQUIRED=true）
- [ ] 配置安全头
- [ ] 定期进行安全审计

### 4. SSL/TLS配置

#### 使用 Let's Encrypt 免费证书

```bash
# 安装 Certbot
sudo apt-get install certbot

# 获取证书
sudo certbot certonly --standalone -d your-domain.com

# 证书位置
# /etc/letsencrypt/live/your-domain.com/fullchain.pem
# /etc/letsencrypt/live/your-domain.com/privkey.pem

# 将证书复制到项目目录
sudo cp /etc/letsencrypt/live/your-domain.com/fullchain.pem /opt/bioplatform/docker/nginx/certs/
sudo cp /etc/letsencrypt/live/your-domain.com/privkey.pem /opt/bioplatform/docker/nginx/certs/

# 配置自动续期
sudo certbot renew --dry-run
```

#### 更新Nginx配置使用HTTPS

参考 `docker/nginx/nginx.conf` 中的HTTPS配置示例。

---

## 附录

### A. 端口映射

| 服务             | 容器端口 | 主机端口 | 说明   |
| ---------------- | -------- | -------- | ------ |
| Nginx            | 80       | 80       | HTTP   |
| Nginx            | 443      | 443      | HTTPS  |
| 主应用           | 3000     | 3000     | 仅内网 |
| WeChat Crawler   | 8000     | 8001     | 仅内网 |
| Company Analysis | 8000     | 8002     | 仅内网 |
| Biotech Agent    | 8000     | 8003     | 仅内网 |
| PostgreSQL       | 5432     | 55432    | 仅内网 |
| Redis            | 6379     | 56379    | 仅内网 |

### B. 服务依赖关系

```
Nginx → 主应用
      ↓
主应用 → 数据库
       ↓
主应用 → Redis
       ↓
主应用 → WeChat Crawler
       ↓
主应用 → Company Analysis
       ↓
主应用 → Biotech Agent
```

### C. 联系与支持

- 项目文档: `README.md`
- 架构文档: `architecture.md`
- 执行纪要: `execution_logs/`
- 开发指南: `DEVELOPMENT_GUIDE.md`

---

_文档版本: 2.0.0_  
_最后更新: 2026-02-20_
