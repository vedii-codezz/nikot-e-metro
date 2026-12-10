-- Trigram search (Landmark Search). Must exist before the GIN indexes in the next migration.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
