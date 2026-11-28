-- Executed automatically by the official postgres image only on first volume initialization.
-- Ensures isolated databases exist for integration and unit test suites alongside hamoola_dev.

SELECT 'CREATE DATABASE hamoola_test'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'hamoola_test')\gexec

SELECT 'CREATE DATABASE hamoola_unit_tests'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'hamoola_unit_tests')\gexec
