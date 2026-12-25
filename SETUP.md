# Add SchemaCanvas by hand

Most projects do not need this page: `npx @mantra-gor/schemacanvas init` does everything, as the [README](README.md) shows. Use these steps if you want the editor in your own code instead.

First install the package:

```bash
npm install --save-dev @mantra-gor/schemacanvas
```

## Without a change to your code

Put `schemacanvas run` in front of the command that starts your development server. This is what `init` does:

```json
{
    "scripts": {
        "dev": "schemacanvas run next dev"
    }
}
```

## In your code

### Vite

```ts
// vite.config.ts
import { defineConfig } from 'vite';
import schemaCanvas from '@mantra-gor/schemacanvas/vite';

export default defineConfig({
    plugins: [schemaCanvas()],
});
```

### Vue

A project made with `npm create vue@latest` runs on Vite. Add the plugin next to those of Vue:

```ts
// vite.config.ts
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import schemaCanvas from '@mantra-gor/schemacanvas/vite';

export default defineConfig({
    plugins: [vue(), schemaCanvas()],
});
```

Keep the other plugins and settings that are in the file. `npm run dev` then prints the address of the editor, and Vue Router does not need a route for it. With Vue CLI, which uses webpack, put `schemacanvas run` in front of your command [as shown above](#without-a-change-to-your-code).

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

## Settings

Every setting is optional. SchemaCanvas reads them from `schemacanvas.config.mjs` in the folder of your project:

```js
import { defineConfig } from '@mantra-gor/schemacanvas';

export default defineConfig({
    route: '/schemadesign',
    dir: './schemadesign',
    allowedHosts: [],
});
```

The file may also end in `.js`, `.cjs`, `.json`, `.ts` or `.mts`; TypeScript needs Node 22.18 or newer. `schemaCanvas({ ... })` takes the same settings, which win over the file.

If a tool restarts your server when a `.json` file changes, let it ignore them, for example `nodemon --ignore '*.schema.json'`. `init` and the Vite plugin do this for you.
