CREATE TABLE `my-project.shop.customers`
(
  id INT64 NOT NULL,
  email STRING(256) NOT NULL OPTIONS(description="Login \"name\"; unique"),
  name STRING DEFAULT 'O\'Brien',
  balance NUMERIC(12, 2) DEFAULT 0,
  created TIMESTAMP DEFAULT CURRENT_TIMESTAMP(),
  address STRUCT<street STRING OPTIONS(description="with number"), city STRING NOT NULL, geo GEOGRAPHY>,
  tags ARRAY<STRING>,
  visits ARRAY<STRUCT<at TIMESTAMP, page STRING>>,
  PRIMARY KEY (id) NOT ENFORCED
)
PARTITION BY DATE(created)
CLUSTER BY email
OPTIONS(
  description="People who've bought"
);
CREATE TABLE `my-project.shop.orders`
(
  order_no INT64 NOT NULL,
  tenant STRING NOT NULL,
  customer_id INT64,
  total BIGNUMERIC,
  PRIMARY KEY (order_no, tenant) NOT ENFORCED,
  FOREIGN KEY (customer_id) REFERENCES `my-project.shop.customers`(id) NOT ENFORCED
);
CREATE VIEW `my-project.shop.open_orders`
AS SELECT o.order_no, c.email FROM `my-project.shop.orders` o JOIN `my-project.shop.customers` c ON c.id = o.customer_id;
