-- Phase 6：全局类型 + 登录读字段 + 评论读切 entries（数据回填见 scripts/migrate-reviews-to-entries.mjs）
-- 幂等。用法：
--   docker compose exec -T postgres psql -U postgres -d comment_system < database/migrate-content-phase6.sql

ALTER TABLE content_fields
  ADD COLUMN IF NOT EXISTS read_login_required BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE content_entries
  ADD COLUMN IF NOT EXISTS source_ref VARCHAR(512);

CREATE UNIQUE INDEX IF NOT EXISTS content_entries_source_ref_idx
  ON content_entries (type_id, source_ref)
  WHERE source_ref IS NOT NULL;

-- 合并同 key 多站点类型 → 保留字段最多（优先已全局）的一份
DO $$
DECLARE
  k TEXT;
  keeper UUID;
  dup UUID;
  best_count INT;
  cnt INT;
BEGIN
  FOR k IN SELECT DISTINCT key FROM content_types LOOP
    SELECT id INTO keeper
      FROM content_types
     WHERE key = k AND site_key IS NULL
     LIMIT 1;

    IF keeper IS NULL THEN
      best_count := -1;
      FOR dup, cnt IN
        SELECT t.id, COUNT(f.id)::int
          FROM content_types t
          LEFT JOIN content_fields f ON f.type_id = t.id
         WHERE t.key = k
         GROUP BY t.id
      LOOP
        IF cnt > best_count THEN
          best_count := cnt;
          keeper := dup;
        END IF;
      END LOOP;
    END IF;

    IF keeper IS NULL THEN
      CONTINUE;
    END IF;

    FOR dup IN SELECT id FROM content_types WHERE key = k AND id <> keeper LOOP
      INSERT INTO content_fields (
        type_id, key, label, field_type, required, position,
        submit_enabled, read_enabled, login_required, read_login_required,
        ai_enabled, is_system, enabled, options, validation, date_created
      )
      SELECT
        keeper, f.key, f.label, f.field_type, f.required, f.position,
        f.submit_enabled, f.read_enabled, f.login_required,
        COALESCE(f.read_login_required, FALSE),
        f.ai_enabled, f.is_system, f.enabled, f.options, f.validation, f.date_created
      FROM content_fields f
      WHERE f.type_id = dup
        AND NOT EXISTS (
          SELECT 1 FROM content_fields x WHERE x.type_id = keeper AND x.key = f.key
        );

      UPDATE content_entries SET type_id = keeper WHERE type_id = dup;
      UPDATE content_slots SET type_id = keeper WHERE type_id = dup;
      UPDATE content_ai_jobs SET type_id = keeper WHERE type_id = dup;
      DELETE FROM content_types WHERE id = dup;
    END LOOP;

    UPDATE content_types SET site_key = NULL, date_updated = NOW() WHERE id = keeper AND site_key IS NOT NULL;
  END LOOP;
END $$;

-- 评论双写开关（读切 entries 留给 scripts/migrate-reviews-to-entries.mjs 回填后再改 source）
UPDATE content_types
   SET settings = COALESCE(settings, '{}'::jsonb)
                 || '{"writeComments":true}'::jsonb,
       date_updated = NOW()
 WHERE key = 'product_review'
   AND COALESCE(settings->>'writeComments', '') = '';
