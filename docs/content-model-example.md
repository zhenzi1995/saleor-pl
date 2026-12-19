# 用「内容模型」搭一个测试文章

后台：模块栏 →「内容模型」→ 选站点 `24kvape`。

## 1. 新建类型

| 字段 | 值 |
| --- | --- |
| Key | `test_article` |
| 名称 | 测试文章 |
| Scope | `global` |
| Renderer | `rich_text` |
| Settings | `{}` |

## 2. 加字段

| Key | 名称 | 类型 | 必填 | 允许提交 | 允许读取 | 登录 | AI |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `title` | 标题 | text | 是 | 是 | 是 | 否 | 是 |
| `author` | 作者 | user | 否 | 是 | 是 | 否 | 是 |
| `published_at` | 发布时间 | datetime | 否 | 是 | 是 | 否 | 是 |
| `category` | 分类 | select | 否 | 是 | 是 | 否 | 是 |
| `tags` | 标签 | tags | 否 | 是 | 是 | 否 | 是 |
| `summary` | 摘要 | textarea | 否 | 是 | 是 | 否 | 是 |
| `body` | 正文 | rich_text | 是 | 是 | 是 | 否 | 是 |

`category` 的 Options 填：

```json
{ "choices": ["News", "Guide", "Test"] }
```

## 3. 新建条目

「内容条目」→「新建条目」，会按上面字段自动生成表单：

- 标题
- 作者
- 发布时间
- 分类下拉
- 标签（逗号分隔）
- 摘要
- 正文

保存后状态默认 `draft`，改成 `published` 才会被公开 API 返回。

## 4. 挂到产品页

「产品页内容位」→「新建内容位」：

- 内容类型：测试文章
- Scope：product（或 global）
- 目标 SKU：留空 = 全站，填 SKU = 指定产品
- position：2
- 展示方式：section / tab / accordion

前台开 `NEXT_PUBLIC_CONTENT_ENGINE=1` 后，PDP 会按 position 渲染。

## 5. 接口验证

```bash
curl "http://localhost:8055/public-api/content/test_article?site=24kvape&productSku=你的SKU"
```

返回的 `entries[].data` 只包含启用的字段（字段级 `read_enabled` 已下线）。
