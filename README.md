# SchemaCanvas

Design your database schema at `/schemadesign` on your own development server. Your diagrams are files in your repository, so they are committed, reviewed and merged with your code.

- Draw tables, relationships, views, areas and notes, or edit the same diagram as DBML
- Import the schema that your project already has, whatever ORM it uses, or SQL scripts, query results, DBML and JSON
- Export SQL for PostgreSQL, MySQL, MariaDB, SQL Server, SQLite, ClickHouse, CockroachDB, Oracle, Snowflake and BigQuery, or DBML, JSON and images
- Development only: it switches itself off when `NODE_ENV` is `production`
- No accounts, no analytics, no connection to your database unless you ask for one, no runtime dependencies

[![SchemaCanvas in a new Vue project: set it up with one command, start the app as always, open /schemadesign, draw a table, write more of them as DBML, and commit the diagram with the code](https://raw.githubusercontent.com/mantra-gor/schemacanvas/main/media/demo.gif)](https://github.com/mantra-gor/schemacanvas/blob/main/media/demo.mp4)

The video uses Vue. It works the same way in other projects. [Watch it in full size](https://github.com/mantra-gor/schemacanvas/blob/main/media/demo.mp4), with a pause button.

## Get started

Run this in the folder of your project:

```bash
npx @mantra-gor/schemacanvas init
```

Then start your app as you always do, for example with `npm run dev`. It prints the address of the editor. Open it and draw:

```text
➜  SchemaCanvas: http://localhost:3000/schemadesign
```

It works with development servers that run on Node, such as those of Next.js, Nuxt, TanStack Start, React Router, SvelteKit, Astro, Angular, Vue, React, Preact, NestJS, Express, Fastify, Hono, Koa, and Laravel with Vite. You need Node 20.19 or newer.

Commit what `init` changed. Your team then has the editor too, after `npm install`.

### If your server does not run on Node

`init` then adds a command that opens the editor by itself: `npm run schemadesign`. In a project without a `package.json`, for example in Python or PHP, you need no setup at all:

```bash
npx @mantra-gor/schemacanvas
```

## Change the settings

You do not have to. If you want to, edit `schemacanvas.config.mjs`, which `init` made in the folder of your project, and restart your server.

| Setting        | Default          | Change it to                                                                |
| -------------- | ---------------- | --------------------------------------------------------------------------- |
| `route`        | `/schemadesign`  | open the editor at another address of your app                              |
| `dir`          | `./schemadesign` | keep your diagrams in another folder                                        |
| `allowedHosts` | none             | open the editor under a name that is not `localhost`, such as `my-app.test` |

## Remove it

```bash
npx schemacanvas remove
```

This takes back what `init` did and uninstalls the package. Your diagrams stay.

## Import your schema

Choose **From this project** when you create a diagram or in the **Import** menu. It lists what your project has:

- **Schema files:** SQL migrations, such as those of Prisma, Drizzle, Flyway or goose, SQL scripts, `schema.prisma` and DBML files. In a monorepo it looks in the whole repository. A Prisma schema and its migrations have the same tables, so import only the one marked as recommended.
- **Databases:** those in your `.env` files and SQLite files. This works with any ORM, also when it defines its tables in code, such as TypeORM, Sequelize, Django or Laravel. You can enter another address, such as `mysql://user:password@localhost:3306/my_db`.

SchemaCanvas connects to a database only when you choose it, reads its structure and changes nothing. It uses the driver of your project, or the command-line client:

| Database                | Package                       | Or the command     |
| ----------------------- | ----------------------------- | ------------------ |
| MySQL, MariaDB          | `mysql2`, `mysql`, `mariadb`  | `mysql`, `mariadb` |
| PostgreSQL, CockroachDB | `pg`, `postgres`              | `psql`             |
| SQL Server              | `mssql`                       |                    |
| SQLite                  | none with Node 22.13 or newer | `sqlite3`          |

For other databases choose **Metadata query**: run the query it shows and paste the result.

An import adds tables and does not update those that are there. To see a changed schema, import it into a new diagram.

## Your diagrams

Each diagram is one file, such as `schemadesign/web-shop.schema.json`. **Commit this folder.**

- Every change is saved to the file at once. Undo in the editor, or with Git.
- You may rename the files; the `id` inside counts. A file you did not rename follows the name of its diagram.
- After `git pull` or a change of branch, the open editor shows the new version when you return to it.
- A file with a merge conflict is reported and never overwritten.
- What only concerns you (theme, hidden tables, the diagram you opened last) stays in your browser.

The files describe your design. SchemaCanvas does not change your database: export SQL and use it in your migrations.

## Security

The editor has no sign-in, and it writes files. It therefore answers only when it is opened as `localhost` (or a name in `allowedHosts`), refuses requests from other websites, and does nothing in production. These checks do not replace a sign-in: do not make your development server public.

## Add it by hand

If `init` does not suit your project, or you want the editor in your own code, see [SETUP.md](SETUP.md).

## Development of this package

```bash
npm install
npm run dev         # the editor alone; diagrams go to dev-diagrams/
npm run build       # dist/
npm run test:ci     # unit tests
npm run test:e2e    # browser tests, need a build and `npx playwright install chromium`
```

## Licence

[AGPL-3.0](LICENSE). Parts of SchemaCanvas are based on another open-source project and were modified; see [NOTICE.md](NOTICE.md). The source code of every version is [on GitHub](https://github.com/mantra-gor/schemacanvas), under the tag with its number, such as `v0.1.0`. Licences of the bundled libraries are in `dist/app/THIRD_PARTY_LICENSES.txt`.
