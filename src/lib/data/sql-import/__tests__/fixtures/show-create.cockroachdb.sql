SET create_table_with_schema_locked=false;
CREATE TYPE public.status AS ENUM ('open', 'closed', 'inactive');
CREATE SEQUENCE public.order_seq MINVALUE 1 MAXVALUE 9223372036854775807 INCREMENT 1 START 1;
CREATE TABLE public.customers (
	id UUID NOT NULL DEFAULT gen_random_uuid(),
	email VARCHAR(120) NOT NULL,
	name STRING NULL,
	tags STRING[] NULL,
	balance DECIMAL(12,2) NULL DEFAULT 0:::DECIMAL,
	meta JSONB NOT NULL DEFAULT '{}':::JSONB,
	status public.status NOT NULL DEFAULT 'open':::public.status,
	created_at TIMESTAMPTZ NOT NULL DEFAULT now():::TIMESTAMPTZ,
	geom GEOMETRY(POINT,4326) NULL,
	score INT8 NULL DEFAULT nextval('public.order_seq'::REGCLASS),
	total DECIMAL(12,2) NULL AS (balance * 2:::DECIMAL) STORED,
	CONSTRAINT customers_pkey PRIMARY KEY (id ASC),
	UNIQUE INDEX customers_email_key (email ASC),
	INVERTED INDEX customers_meta_idx (meta),
	INDEX customers_name_idx (name ASC) STORING (balance),
	INDEX customers_created_idx (created_at DESC) USING HASH WITH (bucket_count=16),
	INVERTED INDEX customers_geom_idx (geom),
	FAMILY "primary" (id, email, name, tags, balance, meta, status, created_at, geom, score, total),
	CONSTRAINT check_balance CHECK (balance >= 0:::DECIMAL)
) LOCALITY REGIONAL BY TABLE IN PRIMARY REGION;
CREATE TABLE public.orders (
	customer_id UUID NOT NULL,
	order_no INT8 NOT NULL DEFAULT unique_rowid(),
	note STRING NULL,
	rowid INT8 NOT VISIBLE NOT NULL DEFAULT unique_rowid(),
	crdb_region public.crdb_internal_region NOT VISIBLE NOT NULL DEFAULT gateway_region()::public.crdb_internal_region,
	CONSTRAINT "primary" PRIMARY KEY (order_no ASC, customer_id ASC),
	CONSTRAINT fk_customer FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE CASCADE,
	INDEX orders_customer_idx (customer_id ASC),
	FAMILY fam_0 (customer_id, order_no, note)
) WITH (schema_locked = true);
CREATE VIEW public.open_customers (id, email) AS SELECT id, email FROM defaultdb.public.customers WHERE status = 'open':::public.status;
ALTER TABLE public.orders VALIDATE CONSTRAINT fk_customer;
COMMENT ON TABLE public.customers IS 'All customers';
