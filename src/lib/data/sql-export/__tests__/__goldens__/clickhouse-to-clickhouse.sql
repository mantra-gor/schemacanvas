CREATE DATABASE IF NOT EXISTS `default`;
CREATE DATABASE IF NOT EXISTS `sales`;

CREATE TABLE `default`.`department` (
    `id` Int32,
    `name` String,
    `head_user_id` Nullable(Int64)
)
ENGINE = MergeTree
ORDER BY (`id`);

CREATE TABLE `sales`.`order` (
    `tenant_id` Int32,
    `id` Int64,
    `user_id` Int64,
    `note` Nullable(String) DEFAULT 'it''s new',
    `total` Decimal(10, 2) DEFAULT 0,
    INDEX `order_user_idx` (`user_id`) TYPE minmax GRANULARITY 1
)
ENGINE = MergeTree
ORDER BY (`tenant_id`, `id`);

CREATE TABLE `sales`.`order item` (
    `tenant_id` Int32,
    `order_id` Int64,
    `line` Int32,
    `qty` Int32 DEFAULT 1,
    CONSTRAINT `order item_check_1` CHECK `qty` > 0
)
ENGINE = MergeTree
ORDER BY (`tenant_id`, `order_id`, `line`);

CREATE TABLE `default`.`tag` (
    `id` Int32,
    `label` String
)
ENGINE = MergeTree
ORDER BY (`id`);

CREATE TABLE `default`.`user` (
    `id` Int64,
    `e-mail` String,
    `full name` Nullable(String) COMMENT 'The user''s "name" -- */ with quotes
and a second line',
    `status` Enum8('active' = 1, 'blocked' = 2, 'it''s odd' = 3) DEFAULT 'active',
    `is_admin` Bool DEFAULT FALSE,
    `created_at` DateTime64 DEFAULT CURRENT_TIMESTAMP,
    `balance` Decimal(10, 2) DEFAULT 0,
    `profile` Nullable(JSON),
    `external_id` Nullable(UUID),
    `manager_id` Nullable(Int64),
    `department_id` Nullable(Int32),
    CONSTRAINT `user_check_1` CHECK `balance` >= 0
)
ENGINE = MergeTree
ORDER BY (`id`)
COMMENT 'Users of the app; it''s */ tricky';

CREATE TABLE `default`.`user_tag` (
    `user_id` Int64,
    `tag_id` Int32
)
ENGINE = MergeTree
ORDER BY (`user_id`, `tag_id`)
COMMENT 'Junction table for the many-to-many relationship user_tags';

-- Views not exported (no stored definition): default.active_users

-- Warnings returned to the app:
-- Views are not exported because the diagram does not store their definitions: default.active_users.
-- ClickHouse has no B-tree indexes; exported as a minmax data skipping index: sales.order index order_user_idx.
-- ClickHouse has no UNIQUE constraints; not exported: default.tag.label, default.user.e-mail.
-- ClickHouse has no auto-increment columns; dropped: user.id.
-- ClickHouse has no foreign keys; relationship not exported: user_manager_fk (user - user), user_department_fk (department - user), department_head_fk (user - department), order_user_fk (user - order), order_item_order_fk (order - order item).
-- Many-to-many relationship cannot be a single foreign key, so a junction table was added: user_tag for user_tags (user - tag).
