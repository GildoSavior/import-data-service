-- Extensões usadas ao longo do projeto
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- Confirmação nos logs
DO $$
BEGIN
  RAISE NOTICE 'import-data-service: Postgres initialized successfully';
END $$;
