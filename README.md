# SchemaCanvas

Design your database schema at `/schemadesign` on your own development server. Your diagrams are files in your repository, so they are committed, reviewed and merged with your code.

- Draw tables, relationships, views, areas and notes, or edit the same diagram as DBML
- Import SQL scripts, query results, DBML and JSON
- Export SQL for PostgreSQL, MySQL, MariaDB, SQL Server, SQLite, ClickHouse, CockroachDB, Oracle, Snowflake and BigQuery, or DBML, JSON and images
- Development only: it switches itself off when `NODE_ENV` is `production`
- No accounts, no analytics, no connection to your database, no runtime dependencies

## Install

```bash
npm install --save-dev @mantra-gor/schemacanvas
npx schemacanvas init   # optional: creates schemacanvas.config.mjs
```

You need Node 20.19 or newer.

## Add it to your server

### Vite

```ts
// vite.config.ts
import { defineConfig } from 'vite';
import schemaCanvas from '@mantra-gor/schemacanvas/vite';

export default defineConfig({
    plugins: [schemaCanvas()],
});
```

### Express

```js
if (process.env.NODE_ENV !== 'production') {
    const { schemaCanvas } = await import('@mantra-gor/schemacanvas');
    app.use(schemaCanvas());
}
```

Put it before `express.json()`, whose size limit is too small for large diagrams. The dynamic import matters: development dependencies are usually not installed in production.

### NestJS

```ts
// main.ts, after NestFactory.create()
if (process.env.NODE_ENV !== 'production') {
    const { schemaCanvas } = await import('@mantra-gor/schemacanvas');
    app.use(schemaCanvas());
}
```

This is for the default Express platform. Set `NODE_ENV=production` where you deploy; NestJS does not do it for you.

### Next.js (App Router)

```ts
// app/schemadesign/[[...path]]/route.ts
export { GET, POST, PATCH, DELETE } from '@mantra-gor/schemacanvas/next';
```

```js
// next.config.mjs
export default {
    serverExternalPackages: ['@mantra-gor/schemacanvas'],
};
```

The folder in `app` and `route` in the config have to be the same. The package has to be installed when you run `next build`; in production the route answers 404.

### Anything else

```bash
npx schemacanvas   # http://localhost:4200/schemadesign
```

This runs the editor on its own server, whatever language or framework your project uses.

## Configuration

`schemacanvas.config.mjs` in the folder of your project. Every setting is optional.

```js
import { defineConfig } from '@mantra-gor/schemacanvas';

export default defineConfig({
    route: '/schemadesign',
    dir: './schemadesign',
    allowedHosts: [],
});
```

| Setting        | Default          | Meaning                                                                        |
| -------------- | ---------------- | ------------------------------------------------------------------------------ |
| `route`        | `/schemadesign`  | Address of the editor                                                          |
| `dir`          | `./schemadesign` | Folder for the diagrams                                                        |
| `allowedHosts` | none             | Host names besides `localhost` that may open the editor, such as `my-app.test` |

The file may also end in `.js`, `.cjs`, `.json`, `.ts` or `.mts`; TypeScript needs Node 22.18 or newer. `schemaCanvas({ ... })` takes the same settings, which win over the file. Restart your server after a change.

## Your diagrams

Each diagram is one file, such as `schemadesign/web-shop.schema.json`. **Commit this folder.**

- Every change is saved to the file at once. Undo in the editor, or with Git.
- You may rename the files; the `id` inside counts. A file you did not rename follows the name of its diagram.
- After `git pull` or a change of branch, the open editor shows the new version when you return to it.
- A file with a merge conflict is reported and never overwritten.
- What only concerns you (theme, hidden tables, the diagram you opened last) stays in your browser.

The files describe your design. SchemaCanvas does not change your database: export SQL and use it in your migrations.

If a tool restarts your server when a `.json` file changes, let it ignore them, for example `nodemon --ignore '*.schema.json'`. The Vite plugin does this by itself.

## Security

The editor has no sign-in, and it writes files. It therefore answers only when it is opened as `localhost` (or a name in `allowedHosts`), refuses requests from other websites, and does nothing in production. These checks do not replace a sign-in: do not make your development server public.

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
