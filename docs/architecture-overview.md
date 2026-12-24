# 评论与内容系统架构总览（通俗版）

> 适用代码：
> - 后台：`/Users/le/Desktop/saleor/pl`（Directus 11 + 自定义扩展）
> - 前台：`/Users/le/Desktop/saleor/24kvape`（Next.js + `@24kvape/storefront-core`）
>
> 本文按当前代码整理，不按历史 README 章节。公开接口以 `docs/content-api-v2.md` 为准。

---

## 0. 先记住五句话

1. **Directus 是后台办公室**：运营在这里看内容、发 AI 任务、管理站点和媒体。
2. **Next.js 是门店**：顾客在 `24kvape` 前台看商品、看评论、写评论。
3. **站点靠域名认**：请求 Host 对应 `sites.domain`，不用每个站单独配一套前端。
4. **内容类型是模板，条目是填好的表**：字段决定“填什么”，内容位决定“贴在哪里”。
5. **媒体在 COS，文本库是独立记事本**：文本库目前只是后台保存文本，还没有接前台和 AI。

---

## 1. 系统总图

```text
                         ┌───────────────────────────┐
                         │        运营浏览器          │
                         └─────────────┬─────────────┘
                                       │ 管理员登录
                                       ▼
┌───────────────────────────┐   ┌──────────────────────────────┐
│       顾客浏览器           │   │   Directus 管理后台            │
│  24kvape 前台             │   │   review.lynkhex.com/admin     │
└─────────────┬─────────────┘   │                                │
              │                 │  Directus Studio              │
              │                 │  + 自定义布局/页面             │
              ▼                 │  + 自定义后台接口              │
┌───────────────────────────┐   │  + AI 调度                     │
│  Next.js 24kvape          │   └──────────────┬───────────────┘
│                           │                  │
│  · 商品/订单页面           │                  │
│  · 登录入口               │                  │
│  · 评论表单               │                  │
│  · 内容位渲染             │                  │
│                           │                  │
│  /api/pl/*      BFF       │──────┐           │
│  /api/pl-file/* 文件代理   │──────┼─────┐     │
└─────────────┬─────────────┘      │     │     │
              │                    ▼     │     ▼
              │              ┌──────────┐ │ ┌───────────────┐
              │              │ /public- │ │ │ PostgreSQL    │
              │              │ api      │ │ │ 业务数据       │
              │              └────┬─────┘ │ └───────┬───────┘
              │                   │       │         │
              │                   ▼       ▼         │
              │             ┌──────────────────────┴──────┐
              │             │ Directus 自定义扩展           │
              │             │ 路由 / 布局 / 启动迁移 / AI   │
              │             └─────────────┬───────────────┘
              │                           │
              │             ┌─────────────┼───────────────┐
              │             ▼             ▼               ▼
              │         ┌───────┐    ┌──────────┐    ┌──────────┐
              │         │ Redis │    │ 本地文件  │    │ COS      │
              │         └───────┘    └──────────┘    │ media-   │
              │                                      │ 130031.. │
              │                                      └──────────┘
              │
              ├──────────────► Logto（登录）
              ├──────────────► Saleor（商品 / 订单 / 渠道）
              └──────────────► Cloudflare Turnstile（验证码）
```

### 各组件一句话

| 组件 | 类比 | 负责什么 |
|---|---|---|
| Next.js 前台 | 门店 | 页面、评论表单、展示、请求转发 |
| Directus | 后台办公室 | 员工操作界面、数据 API、文件、任务 |
| 自定义扩展 | 办公室里的专用插件 | 内容平台、AI、站点、OIDC、后台页面 |
| PostgreSQL | 档案柜 | 所有业务数据和内容 |
| Redis | 临时便签 | Directus 缓存 |
| COS | 外部仓库 | 图片/文件实际存储 |
| Saleor | 商品与订单系统 | 商品、订单、支付状态 |
| Logto | 门禁卡系统 | 顾客登录身份 |
| Turnstile | 门口安检 | 防机器人提交 |

---

## 2. 五个核心名词

| 名词 | 通俗解释 | 例子 |
|---|---|---|
| 站点 site | 一家分店 | `24kvape`，域名 `24kvape.com` |
| 内容类型 content type | 一张表的模板 | 产品评论、常见问题 |
| 字段 field | 模板里的栏目 | 评分、评论内容、媒体文件 |
| 内容条目 content entry | 一张填好的表 | 某个用户对某款产品的评论 |
| 内容位 content slot | 这张表贴在哪家店、哪个位置 | 产品页中的「常见问题」模块 |

### 重要原则

```text
类型和字段是全局共享的
站点差异体现在：内容条目 + 内容位 + 站点域名
```

所以不需要给每个站复制一套内容类型，也不需要每个站单独构建前景代码。

---

## 3. 功能地图

| 功能 | 入口 | 当前状态 | 核心作用 |
|---|---|---|---|
| 站点管理 | 系统配置 → 站点管理 | 已完成 | 域名、站点、渠道绑定 |
| 内容类型 | 扩展信息 → 内容类型 | 已完成 | 定义模板、渲染方式 |
| 内容字段 | 扩展信息 → 内容字段 | 已完成 | 定义字段、校验、AI 开关 |
| 内容列表 | 扩展信息 → 内容列表 | 已完成 | 查看/编辑所有内容条目 |
| 内容位管理 | 内容类型页内 | 已完成 | 决定前台显示哪些模块 |
| 媒体库 | 文件内容 → 媒体库 | 已完成 | 上传素材、COS、AI 抽图 |
| 文本库 | 文件内容 → 文本库 | **只完成存储** | 后台保存文本，尚未接前台/AI |
| AI 生成 | 工作流 → AI 生成 | 已完成 | 按产品生成内容草稿 |
| AI 运行记录 | 工作流 → AI 运行记录 | 已完成 | 看任务成功/失败日志 |
| 用户管理 | 用户中心 → 用户管理 | 已完成 | 顾客资料、AI 虚拟用户 |
| OIDC / AI 配置 | 系统配置 → OIDC / AI | 已完成 | Logto、AI 接口、验证码配置 |
| 评论读取/提交 | 产品页评论区 | 已完成 | 顾客发表产品评论 |
| 产品问答 | 产品页内容位 | 已完成 | 列表展示 + 登录用户提交 |
| 产品评测 | 后台/AI | 前台暂不展示 | 编辑撰写的文章，测试阶段前台不放 |
| 使用教程 | 产品页全站内容位 | 已完成 | 教程内容 + 图片/视频 |
| 单评限制 | 内容类型 → 设置 | 已完成 | 可配置，前端隐藏表单、后端拒绝重复 |
| 后台预览 | 内容列表 | 已完成 | 草稿/待审内容生成预览链接 |

---

## 4. 各功能架构

### 4.1 站点识别：系统怎么知道顾客在看哪家店？

**数据表：**

- `sites`：站点 key、名称、域名、是否启用
- `site_channels`：站点对应的 Saleor 渠道
- `content_slots.site_key`：内容位属于哪个站点

**请求流程：**

```text
顾客访问 https://24kvape.com
        │
        ▼
Next.js BFF /api/pl/*
        │ 自动加请求头 x-storefront-host: 24kvape.com
        ▼
Directus /public-api/content-*
        │
        ▼
按 sites.domain 找到站点
        │
        ▼
读取这个站点 + site_key 为空（全局）的内容
```

服务器端渲染取数时也会带 `storefront-host`，不是只靠浏览器端。

**站点管理页面：**

```text
系统配置 → 站点管理
```

可以新增站点、修改名称和域名、启停用。

**注意：域名是内容归属的关键。**

```text
站点 domain = 24kvape.com
内容条目 domain/site_key = 这个站点
```

如果临时测试域名参与写入，很容易出现：

```text
A 域名写入的评论
B 域名查询为空
```

当前线上站点最好固定一个主域名，测试域名只做跳转或别名，不要在测试域名和正式域名之间来回切换。

---

### 4.2 内容引擎：模板、字段、条目、内容位

#### 内容类型

`content_types` 里每条记录是一个模板：

```text
product_review    产品评论
product_qa        产品问答
product_summary   产品摘要
merchant_profile  商户档案
...其它 FAQ / 教程 / 法规 / 规格 / 文档
```

关键属性：

```text
key        程序用的稳定标识
name       运营看到的名字
scope      product / global 等作用范围
renderer   前台怎么渲染
settings   审核、评分等配置
enabled    是否启用
```

#### 内容字段

`content_fields` + `content_type_fields`：

```text
字段 key       程序用，如 rating / content / media
字段类型       text / textarea / rich_text / rating / media / media_list
是否必填
是否允许 AI 生成
字段提示词
选项与校验
```

字段是全局定义，一个字段可以绑定到多个内容类型。

#### 内容条目

`content_entries` 是一条真正的内容：

```text
type_id       属于哪个模板
site_key      属于哪个站点
channel_slug  属于哪个销售渠道
product_sku   关联哪个产品
slug          产品/页面标识
status        draft / pending / published / scheduled / rejected
data          所有字段值，JSONB
author_*      作者信息
likes         点赞数
```

流程：

```text
内容类型 + 内容字段
        │
        ▼
运营 / 顾客 / AI 填写一条记录
        │
        ▼
content_entries
        │
        ▼
按站点、渠道、产品、状态查出
        │
        ▼
前台渲染
```

#### 内容位

`content_slots` 是“在哪个页面位置显示哪个内容类型”：

```text
site_key     哪个站点
scope        产品页 / 全局等
target_id    指定产品/分类；为空表示通用
type_id      要显示的内容类型
position     排序
label        默认标题
label_i18n   多语言标题
display_mode tab / 区块等
enabled      是否启用
```

比如：

```text
24kvape 站点
产品页
显示 product_qa
标题：问答
```

前台读内容位后就知道要加载哪些类型，而不是写死。

---

### 4.3 前台内容渲染

```text
产品页
  │
  ├─ 服务端预取内容位
  │     └─ /public-api/content-slots
  │
  ├─ 按内容位查询内容条目
  │     └─ /public-api/content-list
  │
  └─ 根据 renderer 渲染
        ├─ faq_list      折叠问答
        ├─ spec_table    规格表
        ├─ doc_list      文档列表
        ├─ tutorial_list 教程
        ├─ regulation_list 法规
        ├─ rich_text     普通文本
        └─ merchant_profile 商户档案
```

产品评论不走通用内容位，它有自己的评论区组件。

产品问答和产品评测虽然配置了内容位，但走自定义组件：

```text
product_qa         问答列表 + 登录用户提交表单
product_evaluation 编辑撰写的评测文章；测试阶段前台不渲染
usage_tutorial     使用教程
```

产品问答表单只在登录后显示；如果类型开启单评限制且当前账号已经提交过，表单会隐藏。

产品评测由后台内容列表或 AI 任务写入，用户端没有提交入口；测试阶段前台通过开关 `FRONTEND_EVALUATION_ENABLED=false` 暂不展示评测区块，后续上线时改回 `true` 即可恢复文章展示。

内容类型里的 `renderer` 决定前端用哪种组件，内容位决定它出现在哪里。

---

### 4.4 评论：从顾客看到提交

#### 读取

```text
产品页评论区
  │
  ├─ 读取 product_review 列表
  ├─ 读取评分统计
  ├─ 显示用户昵称/头像（脱敏）
  └─ 显示审核通过的评论
```

公开接口：

```text
POST /public-api/content-list
POST /public-api/content-stats
POST /public-api/content-detail
```

数据源是 `content_entries`，不是旧的独立评论表。

#### 提交前的门槛

顾客要写评论，前台会先确认：

```text
1. 已登录 Logto
2. 当前账号没有评论过这个产品
3. 有过已支付、已发货/完成的订单
4. 订单里有这个产品
```

订单判断逻辑是：

```text
订单已支付
订单未取消
状态为 FULFILLED，或映射为 other
订单商品 slug 与产品一致
最近 20 条订单
```

这些资格判断目前主要在前端完成：

- 前端查询 `content-my-list` 判断是否已评
- 前端查 Saleor 订单判断是否购买
- 后端 `/content-sub` 负责登录、验证码、限流、字段校验和保存

**这意味着：**

```text
正常页面操作会被拦截
但直接调用公开 API 可以绕过部分前端资格判断
```

购买资格目前仍主要在前端判断；后端 `content-sub` 还没有接入 Saleor 订单校验。

重复提交限制已经改为通用配置：内容类型 settings 里的 `onePerUserProduct`。开启后：

```text
前端：content-my-list 查到已有条目时隐藏表单
后端：content-sub 用 type_id + 账号 + 产品 slug + 站点校验，重复返回 409
```

默认：

```text
product_review    开启
product_evaluation 开启
product_qa        默认关闭（允许问答多条）
```

后台：

```text
扩展信息 → 内容类型 → 选择类型 → 单评限制
```

可以随时切换。

#### 提交流程

```text
点击提交
  │
  ▼
Turnstile 验证码
  │
  ▼
POST /public-api/content-sub
  │
  ├─ 校验 Logto token
  ├─ 限流：账号每分钟提交次数
  ├─ 字段校验（必填、类型、评分范围）
  ├─ account 由服务端按登录用户写入
  ├─ 按类型 settings 决定 pending / published
  └─ 写入 content_entries
```

`product_review` 默认开启审核：

```text
新评论 → pending
后台审核通过 → published
前台只展示 published
后台也可直接改为 rejected
```

评论图片：

```text
评论表单选择图片
  │
  ▼
POST /public-api/content-upload
  │
  ▼
Directus FilesService
  │
  ├─ storage=s3 → COS
  └─ storage=local → 本地
  │
  ▼
返回图片 URL
  │
  ▼
随评论写入 data.media
```

评论上传成功的图片记录在 `directus_files`，**不会自动加进媒体库 `media_files`**。媒体库是运营运营的素材清单。

#### 单评限制

所有内容类型都支持一个通用开关：

```text
settings.onePerUserProduct = true
```

当前默认：

```text
product_review      开启
product_evaluation  开启
product_qa          关闭（允许多条，可在后台打开）
```

行为：

```text
前端：登录后查 content-my-list，已有该产品记录则隐藏表单
后端：content-sub 校验 type + account + product slug + site，重复返回 409
```

产品评论目前还保留了前端会话已评标记和 my-list 检查；购买校验仍在前端。

#### 产品问答 / 评测

提交接口与评论共用：

```text
POST /public-api/content-sub
```

区别：

```text
product_qa：
  content-slug = product_qa
  data = { question, answer }
  当前表单要求问题和回答都填写

product_evaluation：
  仅后台 / AI 文章发布；用户端 content-sub 返回 403
  测试阶段前台不展示评测区块
  后续开放时展示 evaluation_title / rating / content / pros / cons / media
```

---

### 4.5 媒体库与 COS

媒体有两套记录：

| 表 | 作用 |
|---|---|
| `directus_files` | Directus 文件档案：文件 ID、文件名、存储位置 |
| `media_files` | 运营用的可复用媒体库：标题、URL、文件夹、站点 |

因此：

```text
后台上传素材
→ directus_files 存文件
→ media_files 存素材条目
```

#### 上传与存储

```text
媒体库上传 / 评论上传
        │
        ▼
Directus FilesService
        │
        ▼
MEDIA_STORAGE 决定的存储
        ├─ s3 → COS
        └─ local → 本地
```

当前 COS 配置下：

```text
storage = s3
URL = MEDIA_CDN_BASE + STORAGE_S3_ROOT + 文件名
```

例如：

```text
https://media-1300310084.cos.ap-singapore.myqcloud.com/media/xxx.png
```

若仍是本地文件：

```text
/assets/<文件ID>
```

前台再通过：

```text
/api/pl-file/assets/<文件ID>
```

代理到 Directus。

#### 媒体库的用途

- 后台统一上传素材
- 按文件夹管理
- AI 任务的媒体字段从中随机抽图
- 保存到 `media_files`，供运营复用

AI 媒体抽取是：

```text
AI任务字段配置
→ 选择 mediaFolder
→ 从 media_files 对应文件夹随机取一个 URL
```

它不会从顾客评论图片里抽图。

#### 当前媒体经验

- COS 上传地址已正常，形如 COS 默认域名 + `/media/...`
- 旧本地图片仍通过 `/assets` 或 `/api/pl-file/assets` 访问
- 媒体库文件标题已修复新上传 UTF-8 文件名；旧乱码标题在后台显示时自动解码
- 后台详情里媒体字段已经显示图片缩略图，不再只显示原始路径
- `/assets` 需要 Directus Public 对 `directus_files` 的读权限，后台扩展启动时会自动补

---

### 4.6 文本库

`content_text_assets` 表：

```text
title
slug
body
enabled
site_key
date_created / date_updated
```

后台功能：

```text
新建 / 编辑 / 删除 / 搜索
```

当前它只是文本素材仓库：

```text
不参与内容条目渲染
不参与 AI 提示词
没有前台公开读取接口
没有评论/Q&A 自动引用
```

所以目前新建文本不会自动出现在任何网页上。

未来如果要用，可以选三条路：

1. 增加公开接口，前台按 slug 读取页面固定文案
2. 在 AI 任务里选择文本素材，注入提示词
3. 增加文本库引用字段，让内容条目引用文本库

---

### 4.7 AI 生成

#### 一个 AI 任务是什么？

`content_ai_jobs` 里保存：

```text
type_id          生成哪种内容类型
enabled          是否启用
schedule_time    每天运行时间（北京时间 HH:MM）
field_config     每个字段的提示词/媒体文件夹等配置
```

旧的 `site_key / product_source / data_api_url / data_api_password / sample_count / daily_limit / auto_publish` 列只为兼容保留，不再使用。

#### 执行流程

```text
管理员手动运行 / 启用后每天北京时间定点运行
        │
        ▼
POST 统一 AI 数据接口（X-Content-Data-Key）
        │
        ▼
接口返回数组：有几条就生成几条
        │
        ▼
逐条处理：domain / channel / product 直接取该条数据
        │
        ├─ 产品 slug 写入 product_sku
        ├─ media / media_list → 从媒体库随机抽
        ├─ date / datetime → 随机时间
        ├─ 文本类字段 → 组成提示词给 AI
        ├─ AI 返回 JSON
        ├─ 字段校验、失败重试
        ├─ 账号 → 从 AI 用户池分配
        └─ 写入 content_entries
        │
        ▼
直接发布
```

关键点：

- 全局只有一条统一数据接口，所有 AI 任务共用；任务不选站点/渠道
- 平台按数组长度逐条生成；**不设数量上限、不截断、不按 id/source_ref 去重**
- 每条 `domain` / `channel` / `product` 直接使用，不校验渠道-域名或分类-产品关系（由 Saleor 插件负责）
- 内容条目 `site_key` 为空；内容位仍全站通用
- AI 只生成标记了「允许 AI 生成」的字段
- `media` 字段从媒体库抽图
- 文本库目前没有接入 AI
- 生成结果直接发布

#### 自动运行

启用的任务每天按 `schedule_time` 的北京时间运行一次。旧的未设置时间任务保留随机时间兜底。

---

### 4.8 AI 运行记录

`content_ai_runs` 记录每次运行：

```text
job_id
status       running / done / partial / failed
created      成功生成条数
failed       失败条数
skipped      跳过条数
error        错误摘要
started_at
finished_at
```

后台「工作流 → AI 运行记录」可以按任务和状态看日志。

它解决的是：

```text
这次任务跑没跑
生成了几条
哪些产品失败
失败原因是什么
```

而不是查看 AI 的完整生成草稿。

---

### 4.9 用户中心、登录和 OIDC

#### 顾客用户

```text
Logto 登录
  │
  ▼
前台拿到 Logto token
  │
  ▼
content-user-sync
  │
  ▼
写入 comment_users
  │
  ▼
拥有 user_account / email / name / avatar
```

`comment_users` 是顾客资料表，也放 AI 虚拟用户。

内容条目只保存账号字段；公开读取时：

```text
账号脱敏
邮箱脱敏
头像/昵称用于展示
```

后台「用户中心 → 用户管理」查看。

#### 后台管理员用户

后台管理员是 Directus 自己的账号，和 Logto 顾客账号不是同一个体系。

#### 登录边界

- `x-logto-access-token` 或 Bearer token
- token 可能是 opaque token（通过 UserInfo 校验）
- 也可能是 JWT（通过 JWKS 校验）
- 前台登录回调地址需要特殊放行，不能被登录保护中间件丢掉
- 订单相关页面会用 Logto 身份换取 Saleor token

#### 头像

用户头像可以来自外部域名（Google/Logto）。Directus 后台 CSP 的图片规则已允许 `https:`，否则后台会显示 CSP 报错。

---

### 4.10 前台 BFF 和文件代理

浏览器不直接暴露后台地址，而是走同域接口：

```text
浏览器
  │
  ├─ /api/pl/content-*        → Directus /public-api/content-*
  └─ /api/pl-file/assets/*    → Directus /assets/*
```

BFF 会做三件事：

```text
1. 只允许转发公开白名单路径
2. 把浏览器 Host 放进 x-storefront-host
3. 不转发浏览器 Cookie，避免把后台身份带过去
```

白名单：

```text
content-list
content-uuid-list
content-user-list
content-detail
content-my-list
content-user-sync
content-stats
content-slots
content-like
content-upload
content-preview
content-sub
captcha-config
```

它不会代理 `/public-api/content/admin/*`，后台接口对浏览器前台不可达。

服务端渲染时可以直连内容接口，并显式传 `storefront-host`。

---

### 4.11 后台界面、导航和预览

后台仍是 Directus Studio，但做了定制：

```text
扩展信息：内容列表 / 内容类型 / 内容字段
文件内容：媒体库 / 文本库
工作流：AI 生成 / AI 运行记录
用户中心：用户管理
系统配置：OIDC/AI / 站点管理
```

自定义布局：

```text
content_entries        filter-table
content_ai_runs        ai-logs
sites                  site-manage
comment_users          comment-users
content_text_assets    content-texts
media_files            media-library
content_fields         content-fields
content_types          content-types
```

这些布局是后台扩展的一部分；后端启动/升级时，扩展会维护导航和预设。

预览流程：

```text
后台内容详情 → 生成预览链接
→ 前台 /preview/content?token=...
→ /public-api/content-preview
→ 读取草稿/待审条目
```

预览需要后台配置预览地址和签名 secret。

---

## 5. 数据表地图

| 表 | 存什么 |
|---|---|
| `sites` | 站点、域名、启停 |
| `site_channels` | 站点 ↔ Saleor 渠道 |
| `content_types` | 内容模板 |
| `content_fields` | 字段定义 |
| `content_type_fields` | 类型与字段的多对多绑定 |
| `content_entries` | 所有内容条目 |
| `content_slots` | 站点内容位 |
| `comment_users` | 顾客/AI 用户资料 |
| `directus_files` | Directus 文件元数据 |
| `media_files` | 可复用媒体库 |
| `content_text_assets` | 文本库 |
| `content_ai_jobs` | AI 任务 |
| `content_ai_runs` | AI 运行日志 |
| `content_submit_rate_limits` | 提交限流 |
| `app_settings` | OIDC / AI / 验证码 / 限流配置 |

其他如 `channels`、`products` 为 Saleor 同步/渠道所需；`content_models` 是后台页面载体，不是业务数据表。

---

## 6. 当前边界和注意事项

### 已完成

- 完全由 Host 自动识别站点，不需要每个站单独构建前端
- 内容类型和字段全局共享，站点通过条目和内容位区分
- 评论读取、提交、审核、图片上传已切换到内容平台 v2
- 媒体库已接 COS，图片可使用 COS 地址
- AI 任务必须选站点，生成条目属于任务站点
- 后台站点管理、AI 日志、媒体预览、媒体标题修复已定制
- 评论图片旧 `/assets` 权限问题已由后台包自动补权限

### 尚未完成或需要补强

1. **文本库尚未接前台/AI**  
   目前只是 CRUD 存储。

2. **购买校验仍主要靠前端**  
   后端 `content-sub` 已强制执行单评限制（按类型开关），但商品购买资格仍由前端查询 Saleor 订单判断；直接调用 API 仍可能绕过购买校验。

3. **问答/评测的提交规则与审核策略**  
   问答当前要求问题和回答同时填写，默认不审核直接发布；如果产品逻辑是“用户只提问、后台回答”，需要调整表单和后端字段。

4. **站点域名必须保持唯一且稳定**  
   评论/问答按域名和 site_key 归属；测试域名和正式域名混用会导致内容查不到。

5. **COS 密钥建议改成子账号最小权限**  
   不要长期使用整个腾讯云账号的主密钥；`.env` 权限应收紧到 600。

6. **旧文档有历史内容**  
   README 部分章节仍描述旧评论 API；实际应看 `docs/content-api-v2.md`。

7. **旧评论图片不会自动迁 COS**  
   新上传的图片走 COS，历史本地图片继续通过 `/assets` 访问。

8. **AI 生成内容是否发布要明确**  
   任务里 `auto_publish=true` 会直接发布到前台，运营需要确认。

---

## 7. 代码地图

### 后端

```text
extensions/directus-extension-comment-system/
  src/endpoints/content-v2.js        公开内容/评论接口
  src/endpoints/content.js           后台媒体/文本/AI 接口
  src/lib/content-store.js           站点解析、条目读写
  src/lib/content-schema.js          字段校验、状态、公开映射
  src/lib/content-ai-jobs.js         AI 任务执行
  src/lib/content-assets.js          媒体库/文本库
  src/lib/media.js                   存储地址、上传存储
  src/lib/image-upload.js            图片读取
  src/lib/oidc.js                    Logto token 校验
  src/lib/content-bootstrap.js       建表、迁移、默认数据
  src/hooks/index.js                 启动、定时任务
  src/layouts/*                      自定义后台页面
  src/components/*                   后台抽屉/组件
```

### 前台

```text
24kvape/
  src/app/api/pl/[...path]/route.ts         BFF 内容代理
  src/app/api/pl-file/[...path]/route.ts    文件代理
  src/middleware.ts                         登录保护/回调放行
  packages/storefront-core/src/lib/content/  内容读取
  packages/storefront-core/src/hooks/        评论资格、订单 hooks
  src/components/product/ProductContentSections.tsx
  src/components/product/ReviewComposer.tsx
  src/components/account/                    订单页 Review 入口
```

---

## 8. 一句话总结

```text
Directus 管内容和运营
Next.js 管门店和顾客交互
Saleor 管商品和订单
Logto 管登录
COS 管图片文件
按域名认站点
按内容类型和内容位组织页面
AI 从数据接口拉产品、从媒体库抽图、生成草稿
文本库目前是独立记事本，尚未接入口
```
