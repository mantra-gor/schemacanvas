CREATE SCHEMA IF NOT EXISTS "PUBLIC";
CREATE SCHEMA IF NOT EXISTS "sales";

CREATE TABLE "PUBLIC"."department" (
    "id" INTEGER NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "head_user_id" NUMBER(19),
    PRIMARY KEY ("id")
);

CREATE TABLE "sales"."order" (
    "tenant_id" INTEGER NOT NULL,
    "id" NUMBER(19) NOT NULL,
    "user_id" NUMBER(19) NOT NULL,
    "note" VARCHAR(255) DEFAULT 'it''s new',
    "total" NUMBER(10, 2) DEFAULT 0 NOT NULL,
    PRIMARY KEY ("tenant_id", "id")
);

CREATE TABLE "sales"."order item" (
    "tenant_id" INTEGER NOT NULL,
    "order_id" NUMBER(19) NOT NULL,
    "line" INTEGER NOT NULL,
    "qty" INTEGER DEFAULT 1 NOT NULL,
    PRIMARY KEY ("tenant_id", "order_id", "line"),
    CHECK ("qty" > 0)
);

CREATE TABLE "PUBLIC"."tag" (
    "id" INTEGER NOT NULL,
    "label" VARCHAR(255) NOT NULL UNIQUE,
    PRIMARY KEY ("id")
);

CREATE TABLE "PUBLIC"."user" (
    "id" NUMBER(19) AUTOINCREMENT NOT NULL,
    "e-mail" VARCHAR(255) NOT NULL UNIQUE,
    "full name" VARCHAR COMMENT 'The user''s "name" -- */ with quotes
and a second line',
    "status" VARCHAR(50) DEFAULT 'active' NOT NULL,
    "is_admin" BOOLEAN DEFAULT FALSE NOT NULL,
    "created_at" TIMESTAMP_TZ DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "balance" NUMBER(10, 2) DEFAULT 0 NOT NULL,
    "profile" VARIANT,
    "external_id" VARCHAR(36),
    "manager_id" NUMBER(19),
    "department_id" INTEGER,
    PRIMARY KEY ("id"),
    CHECK ("status" IN ('active', 'blocked', 'it''s odd')),
    CHECK ("balance" >= 0)
) COMMENT = 'Users of the app; it''s */ tricky';

CREATE TABLE "PUBLIC"."user_tag" (
    "user_id" NUMBER(19) NOT NULL,
    "tag_id" INTEGER NOT NULL,
    PRIMARY KEY ("user_id", "tag_id")
) COMMENT = 'Junction table for the many-to-many relationship user_tags';

-- Views not exported (no stored definition): PUBLIC.active_users

-- Foreign key constraints
-- Schema: PUBLIC
ALTER TABLE "PUBLIC"."user" ADD CONSTRAINT "user_manager_fk" FOREIGN KEY("manager_id") REFERENCES "PUBLIC"."user"("id") ON DELETE SET NULL;
ALTER TABLE "PUBLIC"."user" ADD CONSTRAINT "user_department_fk" FOREIGN KEY("department_id") REFERENCES "PUBLIC"."department"("id");
ALTER TABLE "PUBLIC"."department" ADD CONSTRAINT "department_head_fk" FOREIGN KEY("head_user_id") REFERENCES "PUBLIC"."user"("id");
ALTER TABLE "PUBLIC"."user_tag" ADD CONSTRAINT "fk_user_tag_user" FOREIGN KEY("user_id") REFERENCES "PUBLIC"."user"("id");
ALTER TABLE "PUBLIC"."user_tag" ADD CONSTRAINT "fk_user_tag_tag" FOREIGN KEY("tag_id") REFERENCES "PUBLIC"."tag"("id");

-- Schema: sales
ALTER TABLE "sales"."order" ADD CONSTRAINT "order_user_fk" FOREIGN KEY("user_id") REFERENCES "PUBLIC"."user"("id") ON DELETE CASCADE;
ALTER TABLE "sales"."order item" ADD CONSTRAINT "order_item_order_fk" FOREIGN KEY("tenant_id", "order_id") REFERENCES "sales"."order"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Warnings returned to the app:
-- Views are not exported because the diagram does not store their definitions: PUBLIC.active_users.
-- Snowflake has no secondary indexes; not exported: sales.order index order_user_idx.
-- Many-to-many relationship cannot be a single foreign key, so a junction table was added: user_tag for user_tags (user - tag).
