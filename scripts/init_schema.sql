-- Enable pgvector extension (run once)
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE products (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  brand TEXT NOT NULL,
  category TEXT NOT NULL,        -- 'makeup' | 'skincare' | 'fashion' | 'hair'
  subcategory TEXT,
  price DECIMAL(10,2),
  description TEXT NOT NULL,
  ingredients TEXT,
  skin_types TEXT[],             -- e.g. {'oily','combination'}
  image_url TEXT,
  affiliate_url TEXT,
  embedding vector(1536)
);

CREATE INDEX ON products USING ivfflat (embedding vector_cosine_ops) WITH (lists = 20);