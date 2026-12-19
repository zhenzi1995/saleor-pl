-- 清空内容列表数据（content_entries）——保留类型/字段/用户配置
-- 用法（在具备 psql 的机器/容器里执行，先备份！）：
--   pg_dump ... > backup.sql 或
--   create table content_entries_bak_20261216 as select * from content_entries;
--   psql -U postgres -d comment_system -f clear-content.sql

\echo '== before =='
select count(*) as content_entries from content_entries;
select count(*) as content_ai_runs from content_ai_runs;
select count(*) as content_ai_logs from content_ai_logs;

begin;

-- 内容列表（全部清空；只删草稿就改成 delete from content_entries where status='draft';）
delete from content_entries;

-- AI 运行记录 / 日志（可选，不需要就删掉这两行）
delete from content_ai_runs;
delete from content_ai_logs;

commit;

\echo '== after =='
select count(*) as content_entries from content_entries;
select count(*) as content_ai_runs from content_ai_runs;
select count(*) as content_ai_logs from content_ai_logs;
