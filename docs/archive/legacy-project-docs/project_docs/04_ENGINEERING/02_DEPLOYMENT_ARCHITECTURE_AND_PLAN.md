# 生物医药AI原生智能平台：部署架构与方案

**文档状态**: 草稿
**版本**: 1.1 (内容扩充版)
**作者**: Manus AI
**日期**: 2026年02月23日

---

## 1. 部署理念与架构总览

我们的部署方案以**自动化、可观测、高可用**为核心理念，全面拥抱云原生和GitOps思想。所有环境（开发、测试、生产）的部署都应是自动化的、可重复的，并拥有完善的监控和告警机制。

平台将采用云原生技术栈进行部署，核心部署环境为**Kubernetes (K8s)**，并为本地开发和测试环境提供**Docker Compose**支持。

### 1.1 部署拓扑 (生产环境)

生产环境将部署在一个高可用的Kubernetes集群中，该集群可以运行在任何主流的云服务商（如AWS EKS, GCP GKE）或自建数据中心之上。下图展示了核心组件的部署拓扑。

```mermaid
---
title: 生产环境部署拓扑图
---
flowchart TD
    subgraph Internet
        User[用户]
    end

    subgraph CloudProvider[云服务商 (例如: AWS)]
        direction TB
        LB[负载均衡器 (ELB/ALB)]

        subgraph VPC[虚拟私有云 (VPC)]
            direction TB
            subgraph PublicSubnet[公有子网]
                direction LR
                IGW[互联网网关]
                NAT[NAT网关]
            end

            subgraph PrivateSubnet[私有子网]
                direction TB
                subgraph K8sCluster[Kubernetes 集群]
                    direction LR
                    subgraph NodeGroup1[节点组 1 (通用计算)]
                        pod1[API网关 Pod]
                        pod2[前端应用 Pod]
                        pod3[核心服务 Pods]
                    end
                    subgraph NodeGroup2[节点组 2 (AI/GPU计算)]
                        pod4[知识提取流水线 Worker Pods]
                        pod5[多模态解析服务 Pods]
                    end
                end

                subgraph DataServices[数据服务]
                    direction LR
                    Postgres[PostgreSQL (RDS/CloudSQL)]
                    Neo4j[Neo4j (Managed Service)]
                    Redis[Redis (ElastiCache)]
                    ES[Elasticsearch (Managed Service)]
                    Milvus[Milvus (Managed Service)]
                end
            end
        end
    end

    User --> LB
    LB --> K8sCluster
    IGW <--> LB
    K8sCluster -- Egress --> NAT --> IGW
    K8sCluster -- 数据读写 --> DataServices
```

### 1.2 环境规划

- **开发环境 (Development)**: 开发者在本地使用Docker Compose一键拉起所有服务，进行功能开发和单元测试。
- **测试环境 (Staging)**: 与生产环境配置一致的K8s集群，用于部署开发分支，进行集成测试、性能测试和UAT。
- **生产环境 (Production)**: 高可用的K8s集群，部署主分支的稳定版本，面向最终用户。

---

## 2. 本地开发环境 (Docker Compose)

以下是用于本地开发的`docker-compose.yml`文件示例。它包含了平台运行所需的所有服务和数据存储。

```yaml
version: "3.8"

services:
  # --- 核心服务 ---
  gateway: # API网关
    build: ./services/gateway
    ports:
      - "8080:8080"
    depends_on:
      - uac-svc
      - knowledge-api

  uac-svc: # 用户与权限中心
    build: ./services/uac-svc
    environment:
      - DATABASE_URL=postgresql://user:password@postgres:5432/biopharma
      - JWT_SECRET=your-super-secret-key

  knowledge-api: # 统一知识服务
    build: ./services/knowledge-api
    environment:
      - DATABASE_URL=...
      - NEO4J_URI=bolt://neo4j:7687
      - ES_HOST=elasticsearch
      - MILVUS_HOST=milvus

  # ... 其他微服务类似 ...

  # --- 数据底座 ---
  postgres:
    image: postgres:14-alpine
    environment:
      - POSTGRES_USER=user
      - POSTGRES_PASSWORD=password
      - POSTGRES_DB=biopharma
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data

  neo4j:
    image: neo4j:4.4
    ports:
      - "7474:7474"
      - "7687:7687"
    volumes:
      - neo4j_data:/data

  elasticsearch:
    image: elasticsearch:7.17.0
    environment:
      - discovery.type=single-node
    ports:
      - "9200:9200"

  milvus:
    # Milvus的Docker Compose配置较为复杂，此处为简化示意
    # 实际部署推荐参考官方文档
    image: milvusdb/milvus:v2.1.0-standalone-cpu
    ports:
      - "19530:19530"

  minio:
    image: minio/minio
    ports:
      - "9000:9000"
      - "9001:9001"
    command: server /data --console-address ":9001"

volumes:
  postgres_data:
  neo4j_data:
```

---

## 3. 生产环境 (Kubernetes)

在K8s中，每个微服务都将作为一个`Deployment`进行部署，并通过`Service`暴露。数据库等有状态服务将使用`StatefulSet`和`PersistentVolume`。

### 3.1 微服务部署示例 (knowledge-api)

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: knowledge-api
  labels:
    app: knowledge-api
spec:
  replicas: 3 # 保证高可用
  selector:
    matchLabels:
      app: knowledge-api
  template:
    metadata:
      labels:
        app: knowledge-api
    spec:
      containers:
        - name: knowledge-api
          image: your-registry/knowledge-api:v1.0.0
          ports:
            - containerPort: 8000
          env:
            - name: DATABASE_URL
              valueFrom:
                secretKeyRef:
                  name: db-credentials
                  key: url
          # --- 资源限制与健康检查 ---
          resources:
            requests:
              cpu: "250m"
              memory: "512Mi"
            limits:
              cpu: "1000m"
              memory: "2048Mi"
          livenessProbe:
            httpGet:
              path: /healthz
              port: 8000
            initialDelaySeconds: 15
            periodSeconds: 20
          readinessProbe:
            httpGet:
              path: /readyz
              port: 8000
            initialDelaySeconds: 5
            periodSeconds: 10

---
apiVersion: v1
kind: Service
metadata:
  name: knowledge-api-svc
spec:
  selector:
    app: knowledge-api
  ports:
    - protocol: TCP
      port: 80
      targetPort: 8000
  type: ClusterIP # 只在集群内部暴露

---
# 自动水平扩缩容配置
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: knowledge-api-hpa
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: knowledge-api
  minReplicas: 3
  maxReplicas: 10
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 80
```

### 3.2 API网关与Ingress

使用`Ingress`资源（如Nginx Ingress Controller）作为集群的流量入口，将外部流量路由到API网关服务，再由API网关分发到内部的各个微服务。

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: api-ingress
  annotations:
    nginx.ingress.kubernetes.io/rewrite-target: /$2
spec:
  rules:
    - host: api.yourdomain.com
      http:
        paths:
          - path: /api(/|$)(.*)
            pathType: Prefix
            backend:
              service:
                name: api-gateway-svc
                port:
                  number: 80
```

---

## 4. CI/CD (持续集成/持续部署) 流程

我们采用基于GitHub Actions的CI/CD流水线，实现从代码提交到部署的全流程自动化。

1.  **开发人员**在本地完成功能开发，并将代码推送到一个功能分支（feature branch）。
2.  **创建Pull Request (PR)** 到主分支（`main`）。
3.  **CI阶段触发 (GitHub Actions)**:
    - **代码检查 (Linting)**
    - **单元测试 (Unit Tests)**
    - **构建Docker镜像**
    - **推送Docker镜像**到容器镜像仓库（如AWS ECR）。
4.  **代码审查 (Code Review)**
5.  **合并PR**到`main`分支。
6.  **CD阶段触发 (ArgoCD)**:
    - 我们将使用**ArgoCD**作为GitOps的实现工具。ArgoCD会持续监控一个专门的部署配置Git仓库。
    - 当`main`分支有新的合并时，一个自动化的脚本会更新部署配置仓库中对应服务的镜像标签。
    - ArgoCD检测到Git仓库中的期望状态与集群中的实际状态不符，自动执行`kubectl apply`，触发Kubernetes的滚动更新，将线上服务平滑地更新到新版本。
