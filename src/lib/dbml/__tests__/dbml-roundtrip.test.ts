// @vitest-environment node
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { DatabaseType } from '@/lib/domain/database-type';
import type { Diagram } from '@/lib/domain/diagram';
import {
    describeDiagram,
    importScript,
} from '@/lib/data/sql-import/__tests__/describe-diagram';
import { applyDBMLText } from '../apply-dbml/apply-dbml-text';
import { exportDiagramDBML } from '../dbml-export/dbml-export';
import { importDBMLToDiagram } from '../dbml-import/dbml-import';

const dumps: [name: string, databaseType: DatabaseType][] = [
    ['pg-dump', DatabaseType.POSTGRESQL],
    ['mysqldump', DatabaseType.MYSQL],
    ['phpmyadmin', DatabaseType.MARIADB],
    ['ssms', DatabaseType.SQL_SERVER],
    ['dbms-metadata', DatabaseType.ORACLE],
    ['prisma', DatabaseType.SQLITE],
    ['show-create', DatabaseType.COCKROACHDB],
];

const readDump = (name: string, databaseType: DatabaseType) =>
    importScript(
        readFileSync(
            fileURLToPath(
                new URL(
                    `../../data/sql-import/__tests__/fixtures/${name}.${databaseType}.sql`,
                    import.meta.url
                )
            ),
            'utf8'
        ),
        databaseType
    );

/** What is left of a diagram in DBML */
const withoutWhatDBMLCannotHold = (diagram: Diagram): Diagram => {
    const tables = diagram.tables!.filter((table) => !table.isView);
    return {
        ...diagram,
        dependencies: [],
        customTypes: diagram.customTypes?.filter((type) => !type.fields),
        tables: tables.map((table) => ({
            ...table,
            fields: table.fields.map((field) => ({
                ...field,
                collation: null,
                // NUMBER(10,0) is NUMBER(10)
                scale: field.scale || null,
                nullable: field.nullable && !field.increment,
            })),
            indexes: table.indexes.map((index) => ({
                ...index,
                type: index.type === 'btree' ? null : index.type,
                name:
                    index.isPrimaryKey && index.fieldIds.length === 1
                        ? ''
                        : index.name,
            })),
            checkConstraints: table.checkConstraints?.map((check) => ({
                ...check,
                expression: check.expression.replace(/`/g, ''),
            })),
        })),
    };
};

describe.each(dumps)('%s (%s)', (name, databaseType) => {
    it.each([false, true])(
        'does not change when its text is applied (inline: %s)',
        async (inline) => {
            const { diagram } = await readDump(name, databaseType);
            const { diagram: result } = await applyDBMLText({
                sourceDiagram: diagram,
                dbml: exportDiagramDBML(diagram, { inline }).dbml,
                databaseType,
            });
            const byId = (a: { id: string }, b: { id: string }) =>
                a.id < b.id ? -1 : 1;
            expect({
                ...result,
                tables: [...result.tables!].sort(byId),
            }).toEqual({
                ...diagram,
                customTypes: diagram.customTypes ?? [],
                dependencies: diagram.dependencies ?? [],
                tables: [...diagram.tables!].sort(byId),
            });
        }
    );

    it('changes in one place when one column is added', async () => {
        const { diagram, lines } = await readDump(name, databaseType);
        const { dbml } = exportDiagramDBML(diagram);
        const { diagram: result } = await applyDBMLText({
            sourceDiagram: diagram,
            dbml: dbml.replace(/(Table [^\n]*\{\n)/, '$1  added_one int\n'),
            databaseType,
        });
        const changed = describeDiagram(result);
        expect(changed.filter((line) => !lines.includes(line))).toEqual([
            expect.stringMatching(/^ {2}added_one (int|INT|INTEGER|NUMBER)/),
        ]);
        expect(changed).toHaveLength(lines.length + 1);
    });

    it('is the same after exporting and importing it', async () => {
        const { diagram } = await readDump(name, databaseType);
        for (const inline of [false, true]) {
            const { dbml } = exportDiagramDBML(diagram, { inline });
            const imported = await importDBMLToDiagram(dbml, { databaseType });
            const describeSorted = (source: Diagram) =>
                describeDiagram(source)
                    .map((line) =>
                        // References in the line of a column have no names
                        inline ? line.replace(/^FK .*?:/, 'FK:') : line
                    )
                    .sort();
            expect(describeSorted(imported)).toEqual(
                describeSorted(withoutWhatDBMLCannotHold(diagram))
            );
        }
    });
});
