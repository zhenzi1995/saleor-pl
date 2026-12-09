-- 让评论图片可被前台公开访问：给 Directus 11 的 Public 策略加 directus_files 只读权限。
-- 需在 Directus 首次启动、建好系统表之后执行（init.sql 阶段这些表还不存在）。
-- 幂等：重复执行不会重复插入。
INSERT INTO directus_permissions (collection, action, fields, policy)
SELECT 'directus_files', 'read', '*', a.policy
FROM directus_access a
WHERE a.role IS NULL AND a."user" IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM directus_permissions p
    WHERE p.collection = 'directus_files'
      AND p.action = 'read'
      AND p.policy = a.policy
  );
