CREATE DATABASE shop;
CREATE TABLE shop.customers (
  id UInt64,
  name String DEFAULT 'it''s "x" \\ y',
  nick Nullable(String) COMMENT 'Shown as "nick";\nsecond line',
  kind Enum8('it\'s' = 1, 'a,b' = 2) DEFAULT 'a,b',
  tags Array(LowCardinality(String)),
  meta Map(String, UInt64),
  pos Tuple(lat Float64, lon Float64),
  price Decimal(10, 2),
  created DateTime('UTC') DEFAULT now(),
  at DateTime64(3) CODEC(Delta, ZSTD),
  day Date MATERIALIZED toDate(created),
  upper_name String ALIAS upper(name),
  `odd "name" ``q``` UInt8,
  INDEX idx_name name TYPE bloom_filter GRANULARITY 4,
  CONSTRAINT price_ck CHECK price >= 0,
  PROJECTION p (SELECT name, count() GROUP BY name)
) ENGINE = MergeTree PARTITION BY toYYYYMM(created) PRIMARY KEY (id, name) ORDER BY (id, name, created) TTL created + INTERVAL 1 YEAR SETTINGS index_granularity = 8192 COMMENT 'Main "table"; with \\ and\nnewline';
CREATE TABLE shop.orders (id UUID DEFAULT generateUUIDv4(), customer_id UInt64, amount Nullable(Decimal(18, 4)), state LowCardinality(Nullable(String)), n Nested(a UInt8, b String), version UInt64) ENGINE = ReplacingMergeTree(version) ORDER BY id;
CREATE TABLE shop.logs (line String, t DateTime) ENGINE = Log;
CREATE TABLE shop.totals (customer_id UInt64, total AggregateFunction(sum, Decimal(18, 4)), n SimpleAggregateFunction(max, UInt64)) ENGINE = AggregatingMergeTree ORDER BY customer_id;
CREATE VIEW shop.names AS SELECT id, upper(name) AS big, n.n AS cnt FROM shop.customers AS c LEFT JOIN (SELECT customer_id, count() AS n FROM shop.orders GROUP BY customer_id) AS n ON n.customer_id = c.id;
CREATE MATERIALIZED VIEW shop.mv TO shop.totals AS SELECT customer_id, sumState(assumeNotNull(amount)) AS total, max(toUInt64(1)) AS n FROM shop.orders GROUP BY customer_id;
CREATE MATERIALIZED VIEW shop.own ENGINE = SummingMergeTree ORDER BY customer_id AS SELECT customer_id, count() AS n FROM shop.orders GROUP BY customer_id;
CREATE TEMPORARY TABLE tmp (a UInt8);
CREATE DICTIONARY shop.dict (id UInt64, name String) PRIMARY KEY id SOURCE(CLICKHOUSE(TABLE 'customers' DB 'shop')) LIFETIME(0) LAYOUT(FLAT());
CREATE TABLE plain (a Int32, b FixedString(16), c IPv4, d Bool) ENGINE = Memory;
