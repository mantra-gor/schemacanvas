import { DatabaseType } from '@/lib/domain/database-type';
import type { SQLParserResult } from '../../common';
import { importDDL } from '../../ddl/import-ddl';

export const fromClickHouse = (sql: string): Promise<SQLParserResult> =>
    importDDL(sql, DatabaseType.CLICKHOUSE);
