import type { DataTypeData } from './data-types';
import { postgresDataTypes } from './postgres-data-types';

// PostgreSQL types CockroachDB rejects in a column definition.
const unsupportedPostgresTypes = new Set([
    'money',
    'line',
    'lseg',
    'box',
    'path',
    'circle',
    'cidr',
    'macaddr',
    'macaddr8',
    'xml',
    'int4range',
    'int8range',
    'numrange',
    'tsrange',
    'tstzrange',
    'daterange',
    'regoper',
    'regoperator',
    'regconfig',
    'regdictionary',
    // Only available through the spatial types
    'point',
    'polygon',
    // Not in every supported version
    'citext',
    'hstore',
    'ltree',
    'vector',
]);

// `geometry` and `geography` are built in, not an extension
export const cockroachdbDataTypes: readonly DataTypeData[] =
    postgresDataTypes.filter(({ id }) => !unsupportedPostgresTypes.has(id));
