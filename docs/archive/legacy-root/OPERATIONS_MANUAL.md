# 生物医药智能平台 - 运维手册

## 目录

1. [系统概述](#系统概述)
2. [日常运维](#日常运维)
3. [监控告警](#监控告警)
4. [备份恢复](#备份恢复)
5. [故障排查](#故障排查)
6. [性能优化](#性能优化)
7. [安全加固](#安全加固)

---

## 系统概述

### 架构组成

- **前端应用**: React + TypeScript + Vite
- **主后端**: Node.js + Express + TypeScript
- **微服务**: 3个Python FastAPI服务
- **数据库**: PostgreSQL 15
- **缓存**: Redis 7
- **反向代理**: Nginx

### 服务端口

| 服务             | 端口   | 说明                 |
| ---------------- | ------ | -------------------- |
| Nginx            | 80/443 | 对外访问端口         |
| 主后端           | 3000   | 内部API服务          |
| WeChat Crawler   | 8001   | 微信爬虫微服务       |
| Company Analysis | 8002   | 企业分析微服务       |
| Biotech Agent    | 8003   | 生物科技智能体微服务 |
| PostgreSQL       | 5432   | 数据库               |
| Redis            | 6379   | 缓存                 |

---

## 日常运维

### 启动服务

```bash
# 生产环境
cd d:\trac_project\biomedical_finance_platform\docker
docker-compose -f docker-compose.prod.yml up -d

# 开发环境
docker-compose -f docker-compose.dev.yml up -d
```

### 停止服务

```bash
docker-compose -f docker-compose.prod.yml down
```

### 查看服务状态

```bash
docker-compose -f docker-compose.prod.yml ps
```

### 查看日志

```bash
# 查看所有服务日志
docker-compose -f docker-compose.prod.yml logs -f

# 查看特定服务日志
docker-compose -f docker-compose.prod.yml logs -f backend
docker-compose -f docker-compose.prod.yml logs -f db
```

### 更新服务

```bash
# 拉取最新代码
git pull

# 重新构建并启动
docker-compose -f docker-compose.prod.yml up -d --build
```

---

## 监控告警

### 健康检查

所有服务都提供健康检查端点：

- 主后端: `GET /api/health`
- WeChat Crawler: `GET /health`
- Company Analysis: `GET /health`
- Biotech Agent: `GET /health`

### 资源监控

```bash
# 查看容器资源使用
docker stats

# 查看Docker系统信息
docker system info
```

### 日志检查

- 错误日志: 搜索 `ERROR`、`CRITICAL` 关键词
- 警告日志: 搜索 `WARN` 关键词
- 访问日志: 检查响应时间和状态码

---

## 备份恢复

### 数据库备份

#### Windows环境

```powershell
cd d:\trac_project\biomedical_finance_platform\docker
.\backup-db.ps1
```

#### Linux/Mac环境

```bash
cd d:\trac_project\biomedical_finance_platform\docker
chmod +x backup-db.sh
./backup-db.sh
```

### 数据库恢复

```bash
# 停止应用服务
docker-compose -f docker-compose.prod.yml stop backend

# 进入数据库容器
docker exec -it biomedical-finance-db bash

# 恢复备份
psql -U postgres -d biomedical_finance < /path/to/backup.sql

# 重启服务
docker-compose -f docker-compose.prod.yml start backend
```

### 备份策略

- **每日备份**: 自动执行，保留7天
- **每周备份**: 每周日执行，保留4周
- **每月备份**: 每月1日执行，保留12个月

---

## 故障排查

### 常见问题

#### 服务无法启动

1. 检查端口是否被占用
2. 查看Docker日志: `docker-compose logs <service>`
3. 检查环境变量配置

#### 数据库连接失败

1. 确认数据库容器正在运行
2. 检查连接字符串配置
3. 验证数据库用户权限

#### 性能问题

1. 检查CPU/内存使用情况
2. 分析慢查询日志
3. 检查Redis缓存命中率

---

## 性能优化

### 数据库优化

- 定期执行 `VACUUM ANALYZE`
- 监控慢查询并优化
- 合理设置连接池大小

### 缓存优化

- 监控Redis内存使用
- 设置合理的TTL
- 定期清理过期键

### 应用优化

- 启用Gzip压缩
- 配置CDN
- 优化前端资源加载

---

## 安全加固

### 定期安全检查

1. 更新系统和依赖包
2. 运行安全扫描: `pnpm audit`
3. 检查日志异常

### 访问控制

- 定期更换密码
- 使用强密码策略
- 限制IP访问

### 数据安全

- 启用SSL/TLS
- 加密敏感数据
- 定期备份验证
