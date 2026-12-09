#!/usr/bin/env node
/**
 * 风控逻辑自检：限流 + 已购校验判断。不联网，fetch 打桩。
 *
 * 用法：
 *   node scripts/verify-risk-logic.mjs
 */

import assert from 'node:assert';
import {
  checkRateLimit,
  rateLimitConfig,
} from '../extensions/directus-extension-comment-system/src/lib/rate-limit.js';
import {
  PurchaseError,
  verifyPurchased,
} from '../extensions/directus-extension-comment-system/src/lib/saleor-purchase.js';
import {
  decryptSecret,
  encryptSecret,
} from '../extensions/directus-extension-comment-system/src/lib/secret.js';

let passed = 0;

async function ok(label, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`[PASS] ${label}`);
  } catch (error) {
    console.error(`[FAIL] ${label} — ${error.message}`);
    process.exitCode = 1;
  }
}

// --- 限流 ---

await ok('限流：默认配置 12 次 / 10 分钟', () => {
  const { limit, windowMs } = rateLimitConfig({});
  assert.equal(limit, 12);
  assert.equal(windowMs, 600000);
});

await ok('限流：窗口内超限拒绝', () => {
  const key = `t:${Date.now()}:${Math.random()}`;
  const cfg = { limit: 2, windowMs: 60000 };
  assert.equal(checkRateLimit(key, cfg).allowed, true);
  assert.equal(checkRateLimit(key, cfg).allowed, true);
  assert.equal(checkRateLimit(key, cfg).allowed, false); // 第 3 次拒绝
});

await ok('限流：过期窗口重置计数', () => {
  // windowMs 为负 → 每次调用时 resetAt 都已过期 → 永远是新窗口
  const key = `t:${Date.now()}:${Math.random()}`;
  const cfg = { limit: 2, windowMs: -1 };
  assert.equal(checkRateLimit(key, cfg).allowed, true);
  assert.equal(checkRateLimit(key, cfg).allowed, true);
  assert.equal(checkRateLimit(key, cfg).allowed, true); // 不会被累计拒绝
});

// --- 敏感字段加密 ---

await ok('加密：加解密往返一致', () => {
  const env = { KEY: 'test-key-123' };
  const cipher = encryptSecret(env, 'secret-password-中文');
  assert.ok(cipher.startsWith('v1:'));
  assert.ok(!cipher.includes('secret-password'));
  assert.equal(decryptSecret(env, cipher), 'secret-password-中文');
});

await ok('加密：旧明文透传 + 密钥不匹配返回空', () => {
  const env = { KEY: 'test-key-123' };
  assert.equal(decryptSecret(env, 'legacy-plaintext'), 'legacy-plaintext');
  const cipher = encryptSecret(env, 'x');
  assert.equal(decryptSecret({ KEY: 'other-key' }, cipher), null);
});

// --- 已购校验（fetch 打桩）---

const ordersOf = (edges) => ({ me: { id: 'u1', orders: { edges } } });
const line = (slug) => ({ variant: { product: { slug } } });
const fakeFetch = (json) =>
  async () => ({ ok: true, json: async () => json });

await ok('已购：已支付且未取消的订单 → 通过', async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return calls === 1
      ? fakeFetch({
          data: {
            externalObtainAccessTokens: { token: 'jwt', errors: [] },
          },
        })()
      : fakeFetch({
          data: ordersOf([
            {
              node: {
                isPaid: true,
                status: 'FULFILLED',
                lines: [line('BANG-001')],
              },
            },
          ]),
        })();
  };
  const result = await verifyPurchased(
    {},
    { accessToken: 'x', productSku: 'bang-001', userId: 'a' },
  );
  assert.equal(result, true);
  globalThis.fetch = undefined;
});

await ok('已购：未支付 / 已取消订单 → 403', async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return calls === 1
      ? fakeFetch({
          data: {
            externalObtainAccessTokens: { token: 'jwt', errors: [] },
          },
        })()
      : fakeFetch({
          data: ordersOf([
            {
              node: { isPaid: false, status: 'FULFILLED', lines: [line('BANG-001')] },
            },
            {
              node: { isPaid: true, status: 'CANCELED', lines: [line('BANG-001')] },
            },
          ]),
        })();
  };
  await assert.rejects(
    verifyPurchased({}, { accessToken: 'x', productSku: 'BANG-001', userId: 'b' }),
    (error) => error instanceof PurchaseError && error.status === 403,
  );
  globalThis.fetch = undefined;
});

console.log(
  process.exitCode
    ? `\n${passed} 项通过，有失败`
    : `\n${passed} 项全部通过`,
);
