import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';

/** Puts the licences of all bundled packages into one file, as they require. */
export const bundledLicenses = (
    fileName: string,
    /** Packages that only style sheets import, which Vite does not list */
    fromStyles: string[]
): Plugin => ({
    name: 'bundled-licenses',
    apply: 'build',
    generateBundle(_, bundle) {
        const folders = new Set(
            fromStyles.map((name) => path.resolve('node_modules', name))
        );
        const addFolderOf = (id: string) => {
            const match = /^\0?(.*\/node_modules\/(?:@[^/]+\/)?[^/]+)\//.exec(
                id
            );
            if (match) folders.add(match[1]);
        };
        // CSS and fonts are not in the chunks, so all modules are listed
        for (const id of this.getModuleIds()) addFolderOf(id);
        for (const file of Object.values(bundle)) {
            if (file.type === 'chunk')
                Object.keys(file.modules).forEach(addFolderOf);
        }

        const sections = [...folders].sort().map((folder) => {
            const { name, version, license } = JSON.parse(
                readFileSync(path.join(folder, 'package.json'), 'utf8')
            );
            const texts = readdirSync(folder)
                .filter((file) =>
                    /^(licen[cs]e|notice|copying|ofl)/i.test(file)
                )
                .map((file) => readFileSync(path.join(folder, file), 'utf8'));
            return [`${name} ${version} (${license})`, ...texts].join('\n\n');
        });
        this.emitFile({
            type: 'asset',
            fileName,
            source: sections.join(`\n\n${'-'.repeat(70)}\n\n`),
        });
    },
});
