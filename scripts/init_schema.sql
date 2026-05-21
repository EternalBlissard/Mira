DROP TABLE products;

CREATE TABLE products (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  brand TEXT NOT NULL,
  category TEXT NOT NULL,
  subcategory TEXT,
  price DECIMAL(10,2),
  description TEXT NOT NULL,
  ingredients TEXT,
  skin_types TEXT[],
  image_url TEXT,
  affiliate_url TEXT,
  embedding vector(1536)
);

CREATE INDEX ON products USING hnsw (embedding vector_cosine_ops);