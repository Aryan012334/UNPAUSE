#!/bin/sh
# Run once by the postgres image when its data folder is new
# (/docker-entrypoint-initdb.d, as the image's superuser POSTGRES_USER).
#
# Unpause's own role, `unpause`: it owns the database `unpause` (and so
# its public schema) and may do everything Unpause needs there – but it is
# no superuser. The image would make POSTGRES_USER one; a superuser can run
# programs on the database host (COPY … TO PROGRAM), so Unpause connects as
# this role instead, and the superuser stays for administration.
# The extensions Unpause uses are installed here, into their own schema
# unpause_ext (lib/pg-extensions.ts): pg_trgm always (the postgres image
# has it), pgvector when the image has it (pgvector/pgvector:pg16).
set -eu
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres -v password="$UNPAUSE_DB_PASSWORD" <<'SQL'
CREATE ROLE unpause LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD :'password';
CREATE DATABASE unpause OWNER unpause;
SQL
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname unpause <<'SQL'
CREATE SCHEMA IF NOT EXISTS unpause_ext AUTHORIZATION unpause;
CREATE EXTENSION IF NOT EXISTS pg_trgm SCHEMA unpause_ext;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'vector') THEN
    CREATE EXTENSION IF NOT EXISTS vector SCHEMA unpause_ext;
  END IF;
END $$;
SQL
