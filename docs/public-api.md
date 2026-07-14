# 评论系统 — 前台开放 API

## 基础信息

| 项 | 说明 |
|----|------|
| Base URL | `https://你的域名/public-api` |
| 临时测试 | `http://188.165.254.15:8055/public-api` |
| 数据格式 | `application/json` |
| 字符编码 | UTF-8 |

### 前置条件（后台配置）

1. **渠道**已创建，记下 `slug`（如 `shop-a`）→ 对应参数 `channelSlug`
2. **产品**已创建，记下 `sku`（如 `SKU-001`）→ 对应参数 `productSku`
3. **Logto** 已配置（发评论接口需要用户登录 Token）

### 鉴权说明

| 接口 | 是否需要登录 |
|------|----------------|
| 提交评论 | ✅ 需要 Logto Access Token |
| 查询评论 | ❌ 公开 |
| 批量评分统计 | ❌ 公开 |
| 批量 AI 摘要 | ❌ 公开 |

发评论时在请求头携带：

```http
Authorization: Bearer <Logto Access Token>
```

---

## 1. 提交评论

用户登录后提交商品评论。

```http
POST /comments
Authorization: Bearer <token>
Content-Type: application/json
```

### 请求体

```json
{
  "channelSlug": "shop-a",
  "productSku": "SKU-001",
  "rating": 8,
  "content": "很好用，推荐购买",
  "mediaLinks": [
    "https://cdn.example.com/review-1.jpg",
    "https://cdn.example.com/review-2.mp4"
  ]
}
```

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| channelSlug | string | ✅ | 渠道标识（后台「渠道」里的 Slug） |
| productSku | string | ✅ | 产品 SKU |
| rating | number | ✅ | 评分，整数 **1～10**（10 分制，非 5 星） |
| content | string | ✅ | 评论正文，纯文本 |
| mediaLinks | string[] | ❌ | 媒体 URL 数组，可传 `[]` 或不传 |

### 成功响应 `200`

```json
{
  "id": "82e42377-52a8-4603-923a-1cff721f8c9d",
  "product_id": "78237baf-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
  "user_id": "032e8a61-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
  "rating": 8,
  "content": "很好用，推荐购买",
  "media_links": ["https://cdn.example.com/review-1.jpg"],
  "date_created": "2026-06-23T06:16:57.074Z"
}
```

### 错误响应

| HTTP | body 示例 | 原因 |
|------|-----------|------|
| 401 | `{ "error": "缺少 Bearer Token" }` | 未带 Token |
| 401 | `{ "error": "..." }` | Token 无效 / 过期 |
| 400 | `{ "error": "参数不完整" }` | 缺少必填字段 |
| 404 | `{ "error": "渠道不存在" }` | channelSlug 错误 |
| 404 | `{ "error": "产品不存在" }` | productSku 错误 |
| 500 | `{ "error": "..." }` | 服务器错误 |

> 首次评论会自动根据 Logto Token 创建评论用户（按邮箱）。

---

## 2. 查询评论列表

商品详情页展示评论，**无需登录**。

```http
GET /comments?channelSlug=shop-a&productSku=SKU-001&page=1&pageSize=20&sortBy=date_created&sortOrder=desc
```

### Query 参数

| 参数 | 必填 | 默认值 | 说明 |
|------|------|--------|------|
| channelSlug | ✅ | — | 渠道 Slug |
| productSku | ✅ | — | 产品 SKU |
| page | ❌ | 1 | 页码，从 1 开始 |
| pageSize | ❌ | 20 | 每页条数，最大 **100** |
| sortBy | ❌ | date_created | `date_created` 或 `rating` |
| sortOrder | ❌ | desc | `asc` 或 `desc` |

### 成功响应 `200`

```json
{
  "items": [
    {
      "id": "uuid",
      "product_id": "uuid",
      "user_id": "uuid",
      "rating": 8,
      "content": "很好用，推荐购买",
      "media_links": ["https://cdn.example.com/a.jpg"],
      "date_created": "2026-06-23T06:16:57.074Z"
    }
  ],
  "total": 1,
  "page": 1,
  "pageSize": 20,
  "totalPages": 1
}
```

### 错误响应

| HTTP | 原因 |
|------|------|
| 400 | `{ "error": "channelSlug 与 productSku 必填" }` |
| 404 | 渠道或产品不存在 |

> 当前列表**不返回用户昵称/邮箱**，仅 `user_id`。如需展示用户名需另行约定。

---

## 3. 批量评分统计

商品列表页展示平均分、评论数，**无需登录**。

```http
POST /comments/stats
Content-Type: application/json
```

### 请求体

```json
{
  "channelSlug": "shop-a",
  "skus": ["SKU-001", "SKU-002", "SKU-003"]
}
```

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| channelSlug | string | ✅ | 渠道 Slug |
| skus | string[] | ✅ | SKU 数组 |

### 成功响应 `200`

```json
[
  { "sku": "SKU-001", "avgRating": 8.5, "count": 12 },
  { "sku": "SKU-002", "avgRating": 0, "count": 0 },
  { "sku": "SKU-003", "avgRating": 9.0, "count": 3 }
]
```

| 字段 | 说明 |
|------|------|
| avgRating | 平均评分（1～10），无评论时为 `0` |
| count | 评论条数 |

---

## 4. 批量 AI 摘要

商品详情页展示 AI 生成的购买摘要，**无需登录**。

```http
POST /comments/ai-summaries
Content-Type: application/json
```

### 请求体

```json
{
  "skus": ["SKU-001", "SKU-002"]
}
```

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| skus | string[] | ✅ | SKU 数组 |

### 成功响应 `200`

```json
[
  {
    "sku": "SKU-001",
    "avgScore": 8.2,
    "summaries": [
      "80% 用户觉得物超所值",
      "多数用户会回购"
    ]
  },
  {
    "sku": "SKU-002",
    "avgScore": 0,
    "summaries": []
  }
]
```

| 字段 | 说明 |
|------|------|
| avgScore | 综合平均分 |
| summaries | 中文摘要文案数组，无数据时 `[]` |

> 摘要由后台 AI 定时任务生成，需开启「系统配置」中的 AI 摘要任务。

---

## 前台对接示例

### JavaScript / Fetch

```javascript
const API_BASE = 'https://你的域名/public-api';

// 查询评论（公开）
async function getComments(channelSlug, productSku, page = 1) {
  const params = new URLSearchParams({
    channelSlug,
    productSku,
    page: String(page),
    pageSize: '20',
    sortBy: 'date_created',
    sortOrder: 'desc',
  });
  const res = await fetch(`${API_BASE}/comments?${params}`);
  if (!res.ok) throw new Error((await res.json()).error);
  return res.json();
}

// 提交评论（需 Logto Token）
async function postComment(logtoAccessToken, payload) {
  const res = await fetch(`${API_BASE}/comments`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${logtoAccessToken}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error((await res.json()).error);
  return res.json();
}

// 列表页批量统计
async function getStats(channelSlug, skus) {
  const res = await fetch(`${API_BASE}/comments/stats`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ channelSlug, skus }),
  });
  if (!res.ok) throw new Error((await res.json()).error);
  return res.json();
}
```

### curl 自测

```bash
# 查评论
curl "http://188.165.254.15:8055/public-api/comments?channelSlug=shop-a&productSku=SKU-001"

# 批量统计
curl -X POST "http://188.165.254.15:8055/public-api/comments/stats" \
  -H "Content-Type: application/json" \
  -d '{"channelSlug":"shop-a","skus":["SKU-001","SKU-002"]}'

# 发评论（TOKEN 换成 Logto 登录后拿到的真实 Access Token）
curl -X POST "http://188.165.254.15:8055/public-api/comments" \
  -H "Authorization: Bearer eyJhbGciOiJSUzI1NiIs..." \
  -H "Content-Type: application/json" \
  -d '{"channelSlug":"shop-a","productSku":"SKU-001","rating":9,"content":"很好","mediaLinks":[]}'
```

> **注意**：`Bearer` 后面必须是 Logto 返回的真实 JWT，不能写 `<Logto_Access_Token>` 占位符。

---

## 接口一览

| 方法 | 路径 | 鉴权 | 用途 |
|------|------|------|------|
| POST | `/comments` | Logto Token | 提交评论 |
| GET | `/comments` | 无 | 分页查评论 |
| POST | `/comments/stats` | 无 | 批量平均分/条数 |
| POST | `/comments/ai-summaries` | 无 | 批量 AI 摘要 |

---

## 评分换算参考（前台展示）

后台存 **1～10** 分。若页面要显示 5 星：

```
星级 = rating / 2   // 例如 8 分 → 4 星
```

---

## 常见问题

**Q：channelSlug 和 productSku 从哪来？**  
A：后台「内容 → 评论系统 → 渠道 / 产品」里配置，发给前台写死或跟商品数据一起下发。

**Q：跨域怎么办？**  
A：推荐前台与 API 同域（Nginx 反代 `/public-api`）。若跨域需服务端配置 CORS。

**Q：评论接口 401？**  
A：检查 Logto Access Token 是否过期、后台 OIDC 是否配置正确。
