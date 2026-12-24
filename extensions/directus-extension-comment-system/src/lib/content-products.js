import { randomUUID } from 'node:crypto';

/**
 * 产品别名：直接由系统随机生成 UUID（不再拼 domain/channel/sku）。
 * 仅作为 AI 任务的来源标识使用，不对外展示。
 */
export function buildProductAliasId() {
  return randomUUID();
}
