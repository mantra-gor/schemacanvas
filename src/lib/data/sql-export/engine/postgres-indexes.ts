import { DatabaseType } from '@/lib/domain/database-type';
import type { IndexType } from '@/lib/domain/db-index';

type Method = Extract<
    IndexType,
    'btree' | 'hash' | 'gin' | 'gist' | 'spgist' | 'brin'
>;
type Rule = { only?: RegExp; except?: RegExp };

const SPATIAL = 'geometry|geography';
const NO_ORDER =
    'xml|point|line|lseg|box|path|polygon|circle|(half|sparse)?vec(tor)?';

/**
 * The column types each index method takes without naming an operator class,
 * tried out on PostgreSQL 18.
 */
const postgresRules: Record<Method, Rule> = {
    btree: { except: rule(`json|${NO_ORDER}`) },
    hash: {
        except: rule(
            `json|${NO_ORDER}|money|(var)?bit|bit varying|ts(vector|query)`
        ),
    },
    // json has to be cast, see postgresIndexPart
    gin: { only: rule('jsonb?|tsvector|hstore|.*\\[\\]') },
    gist: {
        only: rule(
            `point|box|polygon|circle|inet|cidr|ts(vector|query)|hstore|ltree|\\w+range|${SPATIAL}`
        ),
    },
    spgist: {
        only: rule(
            `point|box|polygon|inet|cidr|text|varchar|character varying|citext|(?!\\w+multirange)\\w+range|${SPATIAL}`
        ),
    },
    brin: {
        except: rule(
            `jsonb?|xml|point|line|lseg|path|polygon|circle|(half|sparse)?vec(tor)?|money|bool(ean)?|ts(vector|query)|hstore|ltree|\\w+multirange|.*\\[\\]|.*".*`
        ),
    },
};

const cockroachRules: Partial<Record<Method, Rule>> = {
    btree: { except: rule(`ts(vector|query)|vector|box2d|${SPATIAL}`) },
    hash: { except: rule(`ts(vector|query)|vector|box2d|${SPATIAL}`) },
    gin: { only: rule(`jsonb?|tsvector|.*\\[\\]|${SPATIAL}`) },
    gist: { only: rule(SPATIAL) },
};

function rule(names: string): RegExp {
    return new RegExp(`^(${names})$`);
}

const isMethod = (type: string): type is Method => type in postgresRules;

/** Whether the method can index a column with this SQL type */
export const canIndexInPostgres = (
    method: string,
    sqlType: string,
    target: DatabaseType
): boolean => {
    if (!isMethod(method)) return false;
    const found = (
        target === DatabaseType.COCKROACHDB ? cockroachRules : postgresRules
    )[method];
    if (!found) return false;
    const type = sqlType
        .toLowerCase()
        .replace(/\s*\([^)]*\)/g, '')
        .trim();
    const element = type.replace(/(\[\])+$/, '');
    // An array can be compared if its elements can
    if (element !== type && !canIndexInPostgres('btree', element, target)) {
        return false;
    }
    return found.only ? found.only.test(type) : !found.except?.test(type);
};

/** How the column is written in the column list of the index */
export const postgresIndexPart = (
    method: string | undefined,
    { quoted, sqlType }: { quoted: string; sqlType: string },
    target: DatabaseType
): string => {
    if (target === DatabaseType.COCKROACHDB) return quoted;
    if (method === 'GIN' && /^json$/i.test(sqlType)) {
        return `(${quoted}::jsonb)`;
    }
    // Not the default for network addresses before PostgreSQL 18
    return method === 'GIST' && /^(inet|cidr)$/i.test(sqlType)
        ? `${quoted} inet_ops`
        : quoted;
};
