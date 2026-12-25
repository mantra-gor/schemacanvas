import type { DatabaseEdition } from '@/lib/domain/database-edition';
import type { DatabaseType } from '@/lib/domain/database-type';
import type { Diagram } from '@/lib/domain/diagram';
import { buildDiagram } from '@/lib/data/sql-import/build-diagram';
import { applyDDL } from '@/lib/data/sql-import/ddl/apply-ddl';
import type { DatabaseMetadata } from '../metadata-types/database-metadata';
import { metadataToDDL } from './metadata-to-ddl';

/** There is no script here whose lines a warning could point to */
const withoutLine = (warning: string): string =>
    warning.replace(/^Line \d+: (.)/, (_, first: string) =>
        first.toUpperCase()
    );

export const loadFromDatabaseMetadata = async ({
    databaseType,
    databaseMetadata,
    diagramNumber,
    databaseEdition,
    warnings,
}: {
    databaseType: DatabaseType;
    databaseMetadata: DatabaseMetadata;
    diagramNumber?: number;
    databaseEdition?: DatabaseEdition;
    /** Receives what could not be carried into the diagram */
    warnings?: string[];
}): Promise<Diagram> => {
    const ddl = metadataToDDL(databaseMetadata, databaseType);
    const { diagram, warnings: found } = buildDiagram(
        applyDDL(ddl, databaseType),
        databaseType
    );
    warnings?.push(...new Set(found.map(withoutLine)));

    return {
        ...diagram,
        name:
            databaseMetadata.database_name ||
            (diagramNumber ? `Diagram ${diagramNumber}` : 'New Diagram'),
        databaseEdition,
    };
};
