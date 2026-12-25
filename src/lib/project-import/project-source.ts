import type { DatabaseEdition } from '../domain/database-edition';
import type { DatabaseType } from '../domain/database-type';
import type { ImportMethod } from '../import-method/import-method';

export type ProjectFileKind = 'prisma' | 'migrations' | 'sql' | 'dbml';

/** A schema that is written in files of the user's project */
export interface ProjectFile {
    id: string;
    kind: ProjectFileKind;
    /** A file or a folder, as seen from the folder of the app */
    path: string;
    fileCount: number;
    /** The path of the schema whose tables these migrations make, if known */
    madeFrom?: string;
}

/** A database that the settings of the project name */
export interface ProjectDatabase {
    id: string;
    databaseType: DatabaseType;
    /** Where it is, never with the password */
    address: string;
    /** The file with the settings; none for a file that is the database */
    origin?: string;
}

export interface ProjectSources {
    files: ProjectFile[];
    databases: ProjectDatabase[];
    /** False for a project with too many files to look at all of them */
    isComplete: boolean;
}

/** What one of the sources holds, ready for the import */
export interface ProjectSchema {
    method: ImportMethod;
    text: string;
    databaseType?: DatabaseType;
    databaseEdition?: DatabaseEdition;
    /** The database of the project, for when the text does not tell */
    likelyDatabaseType?: DatabaseType;
}
