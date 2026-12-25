create or replace schema SHOP.PUBLIC;

create or replace TABLE SHOP.PUBLIC.CUSTOMERS (
	ID NUMBER(38,0) NOT NULL autoincrement start 1 increment 1 noorder,
	EMAIL VARCHAR(256) NOT NULL COMMENT 'Login name',
	"Full Name" VARCHAR(16777216) DEFAULT 'O''Brien',
	BALANCE NUMBER(12,2) NOT NULL DEFAULT 0,
	ACTIVE BOOLEAN DEFAULT TRUE,
	CREATED TIMESTAMP_NTZ(9) DEFAULT CURRENT_TIMESTAMP(),
	SEEN TIMESTAMP_TZ(9),
	BIRTH DATE,
	SCORE FLOAT,
	PHOTO BINARY(8388608),
	SETTINGS VARIANT,
	TAGS ARRAY,
	PLACE GEOGRAPHY,
	constraint UQ_EMAIL unique (EMAIL),
	constraint PK_CUSTOMERS primary key (ID)
)COMMENT='People who''ve bought'
;
create or replace TABLE SHOP.SALES.ORDERS cluster by ("CustomerId")(
	"OrderNo" NUMBER(38,0) NOT NULL,
	TENANT VARCHAR(4) NOT NULL,
	"CustomerId" NUMBER(38,0),
	PAID NUMBER(10,2),
	primary key ("OrderNo", TENANT),
	foreign key ("CustomerId") references SHOP.PUBLIC.CUSTOMERS(ID) on delete cascade
);
create or replace view SHOP.SALES.OPEN_ORDERS(
	"OrderNo",
	EMAIL
) as
SELECT o."OrderNo", c.EMAIL FROM SHOP.SALES.ORDERS o JOIN SHOP.PUBLIC.CUSTOMERS c ON c.ID = o."CustomerId";
