// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
    describeDiagram,
    importScript,
} from '../../src/lib/data/sql-import/__tests__/describe-diagram';
import { DatabaseType } from '../../src/lib/domain/database-type';
import { prismaProviderOf, prismaToSQL } from '../project/prisma-schema';

const schemaFor = (provider: string) => `
generator client {
  provider = "prisma-client-js" // not a database
}

datasource db {
  provider = "${provider}"
  url      = env("DATABASE_URL") // "https://example.com"
}

/// People who can sign in { not a block }
model User {
  id        Int       @id @default(autoincrement())
  email     String    @unique @db.VarChar(120)
  fullName  String?   @map("full_name")
  role      Role      @default(ADMIN)
  score     Decimal   @default(1.5) @db.Decimal(10, 2)
  active    Boolean   @default(true)
  createdAt DateTime  @default(now()) @map("created_at")
  posts     Post[]
  liked     Post[]    @relation("likes")
  boss      User?     @relation("team", fields: [bossId], references: [id])
  bossId    Int?
  team      User[]    @relation("team")

  @@index([fullName, createdAt(sort: Desc)])
  @@map("users")
}

model Post {
  id       String @id @default(uuid())
  slug     String @default("it's // \\"new\\"")
  author   User   @relation(fields: [authorId], references: [id], onDelete: Cascade)
  authorId Int
  likedBy  User[] @relation("likes")
  tags     Tag[]

  @@unique([authorId, slug], map: "one_slug") // both of them
}

model Tag {
  scope String
  name  String @id
  posts Post[]
}

model Membership {
  userId Int
  tag    String

  @@id([userId, tag])
}

enum Role {
  ADMIN  @map("admin")
  MEMBER
  /* gone */
}
`;

const factsOf = async (provider: string, databaseType: DatabaseType) => {
    const sql = prismaToSQL(schemaFor(provider));
    const { diagram, warnings } = await importScript(sql, databaseType);
    expect(warnings).toEqual([]);
    return describeDiagram(diagram);
};

describe('a Prisma schema', () => {
    it('names its database', () => {
        expect(prismaProviderOf(schemaFor('mysql'))).toBe('mysql');
        expect(prismaProviderOf('model A { id Int @id }')).toBeUndefined();
    });

    it('has the tables that Prisma makes in PostgreSQL', async () => {
        expect(await factsOf('postgresql', DatabaseType.POSTGRESQL))
            .toMatchInlineSnapshot(`
              [
                "TABLE public._likes",
                "  A text NOT NULL PK",
                "  B int NOT NULL PK",
                "  primary key _likes_AB_pkey (A, B)",
                "  index _likes_B_index (B)",
                "TABLE public._PostToTag",
                "  A text NOT NULL PK",
                "  B text NOT NULL PK",
                "  primary key _PostToTag_AB_pkey (A, B)",
                "  index _PostToTag_B_index (B)",
                "TABLE public.Membership",
                "  userId int NOT NULL PK",
                "  tag text NOT NULL PK",
                "  primary key Membership_pkey (userId, tag)",
                "TABLE public.Post",
                "  id text NOT NULL PK",
                "  slug text NOT NULL DEFAULT 'it''s // "new"'",
                "  authorId int NOT NULL",
                "  primary key Post_pkey (id)",
                "  unique index one_slug (authorId, slug)",
                "TABLE public.Tag",
                "  scope text NOT NULL",
                "  name text NOT NULL PK",
                "  primary key Tag_pkey (name)",
                "TABLE public.users",
                "  id serial NOT NULL PK INCREMENT",
                "  email varchar(120) NOT NULL UNIQUE",
                "  full_name text",
                "  role Role NOT NULL DEFAULT 'admin'",
                "  score numeric(10,2) NOT NULL DEFAULT 1.5",
                "  active boolean NOT NULL DEFAULT true",
                "  created_at timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP",
                "  bossId int",
                "  primary key users_pkey (id)",
                "  unique index users_email_key (email)",
                "  index users_full_name_created_at_idx (full_name, created_at)",
                "FK users_bossId_fkey: users.bossId -> users.id on delete set null on update cascade",
                "FK Post_authorId_fkey: Post.authorId -> users.id on delete cascade on update cascade",
                "FK _likes_A_fkey: _likes.A -> Post.id on delete cascade on update cascade",
                "FK _likes_B_fkey: _likes.B -> users.id on delete cascade on update cascade",
                "FK _PostToTag_A_fkey: _PostToTag.A -> Post.id on delete cascade on update cascade",
                "FK _PostToTag_B_fkey: _PostToTag.B -> Tag.name on delete cascade on update cascade",
                "TYPE public.Role (admin | MEMBER)",
              ]
            `);
    });

    it('has the tables that Prisma makes in MySQL', async () => {
        expect(await factsOf('mysql', DatabaseType.MYSQL))
            .toMatchInlineSnapshot(`
              [
                "TABLE _likes",
                "  A varchar(191) NOT NULL",
                "  B int NOT NULL",
                "  unique index _likes_AB_unique (A, B)",
                "  index _likes_B_index (B)",
                "TABLE _PostToTag",
                "  A varchar(191) NOT NULL",
                "  B varchar(191) NOT NULL",
                "  unique index _PostToTag_AB_unique (A, B)",
                "  index _PostToTag_B_index (B)",
                "TABLE Membership",
                "  userId int NOT NULL PK",
                "  tag varchar(191) NOT NULL PK",
                "  primary key (userId, tag)",
                "TABLE Post",
                "  id varchar(191) NOT NULL PK",
                "  slug varchar(191) NOT NULL DEFAULT 'it''s // "new"'",
                "  authorId int NOT NULL",
                "  unique index one_slug (authorId, slug)",
                "TABLE Tag",
                "  scope varchar(191) NOT NULL",
                "  name varchar(191) NOT NULL PK",
                "TABLE users",
                "  id int NOT NULL PK INCREMENT",
                "  email varchar(120) NOT NULL UNIQUE",
                "  full_name varchar(191)",
                "  role users_role NOT NULL DEFAULT 'admin'",
                "  score decimal(10,2) NOT NULL DEFAULT 1.5",
                "  active boolean NOT NULL DEFAULT true",
                "  created_at datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)",
                "  bossId int",
                "  unique index users_email_key (email)",
                "  index users_full_name_created_at_idx (full_name, created_at)",
                "FK users_bossId_fkey: users.bossId -> users.id on delete set null on update cascade",
                "FK Post_authorId_fkey: Post.authorId -> users.id on delete cascade on update cascade",
                "FK _likes_A_fkey: _likes.A -> Post.id on delete cascade on update cascade",
                "FK _likes_B_fkey: _likes.B -> users.id on delete cascade on update cascade",
                "FK _PostToTag_A_fkey: _PostToTag.A -> Post.id on delete cascade on update cascade",
                "FK _PostToTag_B_fkey: _PostToTag.B -> Tag.name on delete cascade on update cascade",
                "TYPE users_role (admin | MEMBER)",
              ]
            `);
    });

    it.each([
        ['sqlite', DatabaseType.SQLITE],
        ['sqlserver', DatabaseType.SQL_SERVER],
        ['cockroachdb', DatabaseType.COCKROACHDB],
    ])('is read for %s as well', async (provider, databaseType) => {
        const facts = await factsOf(provider, databaseType);
        const foreignKeys = facts.filter((fact) => fact.startsWith('FK '));
        expect(foreignKeys).toHaveLength(6);
        expect(facts.join('\n')).toMatch(
            /TABLE (\w+\.)?users\n {2}id \w+ NOT NULL PK INCREMENT\n/
        );
    });
});
