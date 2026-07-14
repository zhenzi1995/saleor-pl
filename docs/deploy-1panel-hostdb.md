# 1Panel 部署流程（连接宿主机数据库版）

> 目标：评论系统（Directus）**不再自带 postgres / redis 容器**，改为连接 1Panel 已经在跑的 PostgreSQL 和 Valkey（或 Redis）。少跑一套数据库，持久化和隔离都交给 1Panel 统一管理。

## 一、整体思路

| 组件 | 之前（容器版） | 现在（宿主机版） |
|------|----------------|------------------|
| PostgreSQL | compose 里起一个 `postgres` 容器 | 用 1Panel → 数据库 → PostgreSQL **新建一个库** |
| 缓存 | compose 里起一个 `redis` 容器 | 用 1Panel 的 **Valkey**（独立实例，DB 0）；或复用现有 Redis 的 **3 号库** |
| Directus | 容器 | 容器（唯一需要本项目跑的服务） |
| 互通 | compose 内部网络 | 加入 **1Panel 的 docker 网络**，用容器名直连 |

> 关于 Redis：Valkey 是 Redis 的开源版，本身就是独立实例，直接用 DB 0 即可，干净隔离。如果你想复用那个「已经被两个服务用了」的 Redis，就用一个没人占的 DB 编号（比如 3 号库），并配合 `CACHE_NAMESPACE` 加键前缀，避免和别的服务撞 key。**推荐用 Valkey + DB 0**，最省心。

配套文件：
- 编排：`docker-compose.1panel-hostdb.yml`
- 环境变量：`.env.1panel-hostdb.example`（复制为 `.env`）

---

## 二、准备数据库（在 1Panel 里完成）

### 1. 新建 PostgreSQL 数据库

1Panel → **数据库 → PostgreSQL → 创建**：
- 名称：`comment_system`
- 用户名：`comment`
- 密码：设一个强密码（记下来）

创建后点这条库的 **「连接信息」**，记下：
- **容器名 / 内网地址**（形如 `1Panel-postgresql-xxxx`）→ 之后填 `DB_HOST`
- 端口：`5432`

> 注意：`DB_HOST` 必须填**容器名**，不要填 `127.0.0.1`。因为 Directus 在容器里，`127.0.0.1` 指的是它自己。

### 2. 导入业务表结构 init.sql

业务表（channels / products / comment_users / ai_summaries / app_settings 等）以前是靠 postgres 容器首次启动时自动跑 `database/init.sql`。现在用宿主机库，**必须手动导入一次**，否则后面注册 Collection 会失败。

任选一种方式：

**方式 A：1Panel 数据库自带的 SQL 执行入口**
- 进入 `comment_system` 库的管理界面（PGAdmin 或 1Panel 的查询窗口），把项目里 `database/init.sql` 的全部内容粘贴执行。

**方式 B：宿主机命令行**
```bash
# 把 init.sql 拷到服务器后，对着 PG 容器执行
docker exec -i 1Panel-postgresql-xxxx \
  psql -U comment -d comment_system < database/init.sql
```

> `init.sql` 里有 `CREATE EXTENSION IF NOT EXISTS "pgcrypto";`。PostgreSQL 13+ 起 pgcrypto 是「trusted」扩展，库的属主用户就能创建。若提示权限不足，改用 PG 的超级用户（1Panel PostgreSQL 应用参数里的 root/postgres 密码）执行这条 `CREATE EXTENSION` 即可。

### 3. 确认 Valkey（或 Redis）

- 用 **Valkey**：在 1Panel → 数据库（或应用）里找到 Valkey，记下**容器名**（形如 `1Panel-valkey-xxxx`）和**密码**。用 DB 0。
- 复用 **Redis**：记下容器名、密码，选一个没被占用的 DB 编号（如 `3`）。

---

## 三、确认 1Panel 的 docker 网络名

Directus 要用容器名访问 PG / Valkey，必须和它们在同一个 docker 网络里。1Panel 应用默认都挂在自己的网络上，常见名字是 `1panel-network`。

宿主机终端确认：
```bash
docker network ls
# 找到 1panel-network（或类似名字），记下来
```

如果 PG / Valkey 不在 `1panel-network` 上，用下面命令看它们实际在哪个网络：
```bash
docker inspect 1Panel-postgresql-xxxx -f '{{json .NetworkSettings.Networks}}'
```
把那个网络名填到 `.env` 的 `ONEPANEL_NETWORK`。

---

## 四、填写 .env

把 `.env.1panel-hostdb.example` 复制为 `.env`，按下表填写：

| 变量 | 填什么 |
|------|--------|
| `DIRECTUS_PORT` | 对外端口，如 `18055`（反代到它） |
| `PUBLIC_URL` | 反代后的 HTTPS 域名，如 `https://comment.example.com` |
| `ONEPANEL_NETWORK` | 上一步确认的网络名，如 `1panel-network` |
| `DB_HOST` | PG 容器名，如 `1Panel-postgresql-xxxx` |
| `DB_PORT` | `5432` |
| `DB_DATABASE` | `comment_system` |
| `DB_USER` / `DB_PASSWORD` | 新建库的用户名 / 密码 |
| `REDIS` | Valkey：`redis://:密码@1Panel-valkey-xxxx:6379/0`；复用 Redis：`...:6379/3` |
| `CACHE_NAMESPACE` | `directus-comment`（共享 Redis 时尤其重要） |
| `DIRECTUS_KEY` / `DIRECTUS_SECRET` | 各填一段 32 位以上随机串 |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Studio 管理员账号 |
| `OIDC_*` | Logto 地址（也可后续在 Studio 里改） |

---

## 五、创建编排并启动

1Panel → **容器 → 编排 → 创建编排**：
1. 把整个项目目录上传到服务器（编排需要 `Dockerfile`、`Dockerfile.setup`、`extensions/`、`scripts/`，因为 Directus 镜像要本地构建扩展）。
2. 编排内容粘贴 `docker-compose.1panel-hostdb.yml`。
3. 环境文件用上一步的 `.env`。
4. 启动。

启动顺序（compose 自动处理）：
1. 构建并启动 `directus` → 连上 PG/Valkey，自动建好 `directus_*` 系统表和管理员。
2. 健康检查通过后，`setup` 容器跑一次，把业务表注册成 Studio 的 Collection 并做侧边栏裁剪，然后退出。

看日志确认：
```bash
docker logs -f comment-system-directus   # 看 Directus 是否正常连库
docker logs comment-system-setup         # 看 Collection 是否注册成功
```

---

## 六、配置反向代理 + HTTPS

1Panel → **网站 → 创建网站（反向代理）**：
- 域名：`comment.example.com`
- 代理目标：`http://127.0.0.1:18055`（即 `DIRECTUS_PORT`）
- 申请 / 绑定 SSL 证书，开启强制 HTTPS

> `PUBLIC_URL` 必须和这里的域名完全一致，否则 Studio 后台资源和 OIDC 回调会出问题。

---

## 七、验证

- 打开 `https://comment.example.com` → 用 `ADMIN_EMAIL/ADMIN_PASSWORD` 登录 Studio。
- 左侧「内容 → 评论系统」应能看到 渠道 / 产品 / 用户 / 评论 / AI 摘要 / 媒体 / 系统配置。
- 健康检查：`https://comment.example.com/server/health` 返回 ok。
- 开放 API：`https://comment.example.com/public-api/`。

---

## 八、升级 / 重新注册

```bash
# 改了扩展或脚本后，重新构建并启动
docker compose -f docker-compose.1panel-hostdb.yml up -d --build

# 只想重跑 Collection 注册
docker compose -f docker-compose.1panel-hostdb.yml up setup
```

数据全部在 1Panel 的 PostgreSQL 库里，删/重建 Directus 容器不会丢数据。上传文件在 `comment_system_uploads` 卷里。

---

## 九、和旧容器版的区别小结

- 删掉了 compose 里的 `postgres`、`redis` 两个 service 和对应的 `comment_system_pg` 数据卷。
- 新增 `networks.onepanel`（external）接入 1Panel 网络。
- `DB_HOST` / `REDIS` 从写死的 `postgres` / `redis` 改成 1Panel 容器名，由 `.env` 注入。
- 多了「手动导入 init.sql」这一步（因为不再有首启动自动初始化）。
