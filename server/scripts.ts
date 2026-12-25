// Finds the script in package.json that starts the user's development server.

export type Scripts = Record<string, string>;

export const PREFIX = 'schemacanvas run ';
/** For servers that do not run on Node: the editor gets a server of its own */
export const SEPARATE_SCRIPT = 'schemadesign';

/** Tools that run on Node. Only some of their commands start a server. */
const NODE_TOOLS = new Set(
    `node nodemon node-dev tsx ts-node ts-node-dev tsnd babel-node swc-node jiti
    concurrently run-p run-s npm-run-all npm-run-all2 fastify nest`.split(/\s+/)
);

/** Commands that are only for development; "" is the tool without a command */
const DEV_COMMANDS: Record<string, string[]> = {
    vite: ['', 'dev', 'serve'],
    next: ['', 'dev'],
    nuxt: ['dev'],
    nuxi: ['dev'],
    astro: ['dev', 'start'],
    ng: ['serve', 's', 'dev'],
    'react-router': ['dev'],
    remix: ['dev', 'vite:dev'],
    vinxi: ['dev'],
    vike: ['', 'dev'],
    waku: ['dev'],
    qwik: ['dev'],
    'svelte-kit': ['dev'],
    vitepress: ['dev'],
    quasar: ['dev'],
    rsbuild: ['', 'dev'],
    rspack: ['dev', 'serve'],
    webpack: ['serve'],
    'webpack-dev-server': [''],
    parcel: ['', 'serve'],
    'vue-cli-service': ['serve'],
    'react-scripts': ['start'],
    'react-app-rewired': ['start'],
    craco: ['start'],
    gatsby: ['develop'],
    strapi: ['develop', 'dev'],
    docusaurus: ['start'],
    nodemon: [''],
    'ts-node-dev': [''],
    tsnd: [''],
    'node-dev': [''],
};

/** Tools that start the servers of several projects in one repository */
const WORKSPACE_TOOLS =
    /^(turbo|nx|lerna|moon)\b|^(pnpm|yarn|npm)\b.*\s(-r|--recursive|--filter|-F|-w|--workspaces?|workspaces?|--parallel)\b/;

interface Command {
    text: string;
    start: number;
}

/** The commands of a script, without variables: "A=1 tsc && vite" has two */
const commandsOf = (script: string): Command[] =>
    [...script.matchAll(/(?:"(?:\\.|[^"\\])*"|'[^']*'|[^&|;"'])+/g)].map(
        ({ 0: part, index }) => {
            const [before] = /^[\s(]*(?:\w+=(?:"[^"]*"|'[^']*'|\S*)\s+)*/.exec(
                part
            )!;
            return {
                text: part.slice(before.length).trim(),
                start: index + before.length,
            };
        }
    );

/** Without what only prepares the environment, such as "cross-env A=1" */
const withoutRunner = (command: string): string[] => {
    let words = command.split(/\s+/);
    if (/^(dotenvx?|doppler|infisical|varlock|env-cmd)$/.test(words[0])) {
        words = words.slice(words.indexOf('--') + 1);
    }
    while (/^(cross-env|cross-env-shell|npx|\w+=.*)$/.test(words[0] ?? '')) {
        words = words.slice(1);
    }
    return words;
};

type Kind = 'dev' | 'node' | 'workspace' | 'other';

const kindOf = (command: string, scripts: Scripts, depth = 0): Kind => {
    if (WORKSPACE_TOOLS.test(command)) {
        return 'workspace';
    }
    const words = withoutRunner(command);
    const tool = (words[0] ?? '')
        .replace(/^.*[\\/]/, '')
        .replace(/\.(cmd|js)$/, '');
    const next = words[1] ?? '';
    const subcommand = next.startsWith('-') ? '' : next;

    // "npm run dev:web" is what the script "dev:web" is
    if (/^(npm|pnpm|yarn)$/.test(tool)) {
        const target = scripts[next === 'run' ? (words[2] ?? '') : next];
        return target && depth < 5
            ? (serverIn(target, scripts, depth + 1)?.kind ?? 'other')
            : 'other';
    }
    if (tool === 'nest') {
        return subcommand !== 'start'
            ? 'other'
            : /\s(--watch|-w|--debug|-d)\b/.test(command)
              ? 'dev'
              : 'node';
    }
    if (DEV_COMMANDS[tool]) {
        // Some take the name of a file or folder: "nodemon server.js"
        const takesPath = ['vite', 'parcel'].includes(tool)
            ? !/^(build|preview|optimize|watch|help)$/.test(subcommand)
            : NODE_TOOLS.has(tool);
        return takesPath || DEV_COMMANDS[tool].includes(subcommand)
            ? 'dev'
            : 'other';
    }
    return !NODE_TOOLS.has(tool)
        ? 'other'
        : /^(node|tsx)$/.test(tool) && /\s(--watch|watch)\b/.test(command)
          ? 'dev'
          : 'node';
};

/** The command of a script that starts a server; the last one runs longest */
function serverIn(script: string, scripts: Scripts, depth = 0) {
    return commandsOf(script)
        .map(({ text, start }) => ({
            start,
            kind: kindOf(text, scripts, depth),
        }))
        .filter(({ kind }) => kind !== 'other')
        .pop();
}

export type Connection =
    /** `script` starts the server of the user and the editor */
    | { kind: 'connected'; script: string; scripts: Scripts }
    /** `script` starts the editor alone */
    | { kind: 'separate'; script: string; scripts: Scripts }
    /** This is not the folder of one app */
    | { kind: 'workspace' };

const DEV_NAMES = ['dev', 'start:dev', 'develop', 'development'];

export const connect = (scripts: Scripts): Connection => {
    const connected = Object.keys(scripts).find((name) =>
        scripts[name].includes(PREFIX)
    );
    if (connected) {
        return { kind: 'connected', script: connected, scripts };
    }

    const withPrefix = (script: string, start: number) =>
        script.slice(0, start) + PREFIX + script.slice(start);

    const usual = [...DEV_NAMES, 'serve', 'start'].filter(
        (name) => scripts[name]
    );
    for (const name of usual.length > 0 ? usual : Object.keys(scripts)) {
        const server = serverIn(scripts[name], scripts);
        if (server?.kind === 'workspace') {
            return { kind: 'workspace' };
        }
        // "start" may be what runs in production, so it has to be sure there
        if (
            server?.kind === 'dev' ||
            (server?.kind === 'node' && DEV_NAMES.includes(name))
        ) {
            return {
                kind: 'connected',
                script: name,
                scripts: {
                    ...scripts,
                    [name]: withPrefix(scripts[name], server.start),
                },
            };
        }
    }

    // A server with no script for development gets one
    const production = scripts.start && serverIn(scripts.start, scripts);
    if (production && production.kind === 'node' && !scripts.dev) {
        return {
            kind: 'connected',
            script: 'dev',
            scripts: {
                ...scripts,
                dev: withPrefix(scripts.start, production.start),
            },
        };
    }
    return {
        kind: 'separate',
        script: SEPARATE_SCRIPT,
        scripts: { ...scripts, [SEPARATE_SCRIPT]: 'schemacanvas' },
    };
};

export const disconnect = (scripts: Scripts): Scripts => {
    const result = Object.fromEntries(
        Object.entries(scripts)
            .filter(
                ([name, script]) =>
                    name !== SEPARATE_SCRIPT || script !== 'schemacanvas'
            )
            .map(([name, script]) => [name, script.replaceAll(PREFIX, '')])
    );
    // connect() made this one from "start"
    if (scripts.dev?.includes(PREFIX) && result.dev === result.start) {
        delete result.dev;
    }
    return result;
};
