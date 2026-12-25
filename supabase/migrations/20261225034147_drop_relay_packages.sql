-- Migration: drop_relay_packages
-- The table and its cleanup function belong to another project and were
-- created in this database by mistake. Nothing here uses them, and anybody could
-- write to the table without an account. Neither exists in a database rebuilt from
-- this repository. No CASCADE: an unknown dependency must stop the migration.
DROP FUNCTION IF EXISTS public.cleanup_expired_relay_packages();
DROP TABLE IF EXISTS public.relay_packages;
