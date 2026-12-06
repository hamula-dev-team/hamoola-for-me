-- =============================================================================
-- Hamoola PostgreSQL Initial Database Setup (Executed only on empty volumes)
-- =============================================================================
SELECT 'CREATE DATABASE hamoola_dev'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'hamoola_dev')\gexec
