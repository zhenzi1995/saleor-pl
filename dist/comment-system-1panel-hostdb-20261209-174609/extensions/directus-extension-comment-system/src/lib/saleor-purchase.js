/**
 * 评论「已购买」服务端校验。
 *
 * 前台传的是 Logto access token；先按 Saleor OIDC 插件换 Saleor JWT，
 * 换不到就尝试直接用 Logto token 读 me（只读通常可行）。
 * 任何一步失败都抛错，由调用方决定是否放行；默认类型设置不开启校验。
 */

const CACHE_TTL_MS = 5 * 60 * 1000;
const NEGATIVE_TTL_MS = 60 * 1000;
const cache = new Map();

const ORDERS_QUERY = `
  query PurchasedProducts {
    me {
      id
      orders(first: 100) {
        edges {
          node {
            id
            status
            isPaid
            lines {
              productName
              variant {
                product {
                  slug
                }
              }
            }
          }
        }
      }
    }
  }
`;

const TOKEN_EXCHANGE_MUTATION = `
  mutation ObtainSaleorToken($pluginId: String!, $input: JSONString!) {
    externalObtainAccessTokens(pluginId: $pluginId, input: $input) {
      token
      errors {
        message
        code
      }
    }
  }
`;

export class PurchaseError extends Error {
  constructor(message, status = 503) {
    super(message);
    this.name = 'PurchaseError';
    this.status = status;
  }
}

function saleorUrl(env) {
  return String(env.SALEOR_API_URL || 'https://lynkvape.com/graphql/').trim();
}

async function postGraphql(env, query, variables, token) {
  const url = saleorUrl(env);
  if (!url) throw new PurchaseError('未配置 SALEOR_API_URL', 503);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ query, variables }),
      signal: controller.signal,
    });
    const json = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new PurchaseError(`Saleor 校验失败（HTTP ${response.status}）`, 503);
    }
    if (Array.isArray(json.errors) && json.errors.length) {
      throw new PurchaseError(json.errors[0]?.message || 'Saleor 返回错误', 503);
    }
    return json.data ?? {};
  } catch (error) {
    if (error instanceof PurchaseError) throw error;
    if (error?.name === 'AbortError') throw new PurchaseError('Saleor 校验超时', 503);
    throw new PurchaseError(error.message || 'Saleor 校验失败', 503);
  } finally {
    clearTimeout(timer);
  }
}

async function obtainSaleorToken(env, accessToken, idToken) {
  const pluginId =
    String(env.SALEOR_OIDC_PLUGIN_ID || '').trim() ||
    'mirumee.authentication.openidconnect';

  const input = { token: accessToken };
  if (idToken) input.id_token = idToken;

  try {
    const data = await postGraphql(
      env,
      TOKEN_EXCHANGE_MUTATION,
      { pluginId, input: JSON.stringify(input) },
      null,
    );
    const result = data.externalObtainAccessTokens;
    if (result?.token) return result.token;
  } catch {
    // 换不到就退回 Logto token；读 me.orders 通常仍可用
  }

  return accessToken;
}

function isPurchased(data, productSku) {
  const target = String(productSku || '').trim().toLowerCase();
  if (!target) return false;
  const orders = data?.me?.orders?.edges ?? [];
  return orders.some((edge) => {
    const order = edge?.node;
    if (!order?.isPaid || order.status === 'CANCELED') return false;
    return (order.lines ?? []).some(
      (line) => String(line?.variant?.product?.slug || '').toLowerCase() === target,
    );
  });
}

export async function verifyPurchased(
  env,
  { accessToken, idToken, productSku, userId },
) {
  const cacheKey = `${userId || 'anon'}:${String(productSku || '').toLowerCase()}`;
  const cached = cache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    if (!cached.purchased) {
      throw new PurchaseError('未找到该产品的已支付订单', 403);
    }
    return true;
  }

  if (!accessToken) {
    throw new PurchaseError('需要登录后校验购买记录', 401);
  }

  const token = await obtainSaleorToken(env, accessToken, idToken);
  const data = await postGraphql(env, ORDERS_QUERY, {}, token);
  if (!data?.me) {
    throw new PurchaseError('无法校验购买记录，请确认登录状态或 SALEOR_API_URL', 503);
  }
  const purchased = isPurchased(data, productSku);

  cache.set(cacheKey, {
    purchased,
    expiresAt: Date.now() + (purchased ? CACHE_TTL_MS : NEGATIVE_TTL_MS),
  });

  if (!purchased) {
    throw new PurchaseError('未找到该产品的已支付订单', 403);
  }
  return true;
}
