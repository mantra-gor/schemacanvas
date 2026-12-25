import { spawn } from 'node:child_process';
import { constants } from 'node:os';
import { DEFAULT_ROUTE, loadConfig } from './config';

const quotedForWindows = (text: string) =>
    /^[\w\-./\\:=@,+]+$/.test(text) ? text : `"${text.replaceAll('"', '\\"')}"`;

/**
 * Starts a command through the shell, as package managers do with scripts:
 * some commands are files that only a shell can run, such as `next.cmd` on
 * Windows and `pnpm` without its install script.
 */
export const start = (command: string[], env = process.env) =>
    process.platform === 'win32'
        ? spawn(command.map(quotedForWindows).join(' '), {
              stdio: 'inherit',
              shell: true,
              env,
          })
        : spawn('sh', ['-c', 'exec "$0" "$@"', ...command], {
              stdio: 'inherit',
              env,
          });

/** Starts the user's development server with the editor in it. */
export const run = async (command: string[], registerFile: string) => {
    const env = { ...process.env };
    if (env.NODE_ENV !== 'production') {
        const { route } = await loadConfig().catch((error: Error) => {
            // A mistake in the config must not stop the app of the user
            console.error(`[schemacanvas] ${error.message}`);
            return { route: DEFAULT_ROUTE };
        });
        env.SCHEMACANVAS_ROOT = process.cwd();
        env.SCHEMACANVAS_ROUTE = route;
        // Processes that the command starts inherit this
        env.NODE_OPTIONS = [
            env.NODE_OPTIONS,
            `--require=${JSON.stringify(registerFile)}`,
        ]
            .filter(Boolean)
            .join(' ');
    }

    const child = start(command, env);
    // Ctrl+C reaches the child too; this process ends when the child has
    process.on('SIGINT', () => {});
    for (const signal of ['SIGTERM', 'SIGHUP'] as const) {
        process.on(signal, () => child.kill(signal));
    }
    child.on('exit', (code, signal) => {
        // As shells do it for a program that a signal ended
        process.exit(code ?? 128 + constants.signals[signal!]);
    });
};
