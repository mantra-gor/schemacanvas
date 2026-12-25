import type * as dbmlParser from '@dbml/parse';
import type {
    Column,
    CompileError,
    Compiler,
    Database,
    Ref,
    Table,
    TablePartial,
} from '@dbml/parse';
import { DBMLValidationError } from './dbml-import-error';

type ParserLibrary = typeof dbmlParser;

/** Reads a DBML file; rejects with a DBMLValidationError for the first error */
export const parseDBML = async (dbml: string): Promise<Database> => {
    // Large, and only needed once somebody uses DBML
    const library = await import('@dbml/parse');
    const { DEFAULT_ENTRY, MemoryProjectLayout } = library;

    // A byte order mark is not part of the text
    const source = dbml.replace(/^\uFEFF/, ' ');
    const layout = new MemoryProjectLayout();
    layout.setSource(DEFAULT_ENTRY, source);
    const compiler = new library.Compiler(layout);

    const [error] = [...compiler.parse.errors()].sort(
        (a, b) => a.start - b.start
    );
    if (error) {
        const { line, column } = error.nodeOrToken.startPos;
        throw new DBMLValidationError(
            describeError(error, source, library),
            line + 1,
            column + 1
        );
    }

    const database = compiler.parse.rawDb();
    if (!database) throw new Error('The DBML could not be read');
    return completeModel(database, readColumnTexts(compiler, library), library);
};

const describeError = (
    { code, diagnostic, start }: CompileError,
    source: string,
    { CompileErrorCode }: ParserLibrary
): string => {
    switch (code) {
        case CompileErrorCode.UNEXPECTED_NEWLINE:
            return 'A text in quotes is not closed on this line';
        case CompileErrorCode.INVALID_CUSTOM_CONTEXT:
            return `"${source.slice(start).match(/^[^\s{:[]*/)![0]}" is not an element of DBML`;
        default:
            // The parser's name for text between backticks
            return diagnostic
                .replace(
                    /\ba function expression/g,
                    'an expression in backticks'
                )
                .replace(/function expression/g, 'expression in backticks');
    }
};

/** What was written for a column where the parser's model is not exact */
interface ColumnText {
    /** `enum('a','b')`: the model has `enum(a,b)` */
    type: string;
    /** `0.00` or a large number: the model has a JavaScript number */
    defaultValue?: string;
}

/** By the position of the column in the text */
const readColumnTexts = (
    compiler: Compiler,
    {
        BlockExpressionNode,
        FunctionApplicationNode,
        ListExpressionNode,
    }: ParserLibrary
): Map<number, ColumnText> => {
    const program = compiler.parse.ast();
    const textOf = (node: { start: number; end: number } | undefined) =>
        node && program.source.slice(node.start, node.end);

    const texts = new Map<number, ColumnText>();
    for (const { body } of program.declarations) {
        if (!(body instanceof BlockExpressionNode)) continue;
        for (const line of body.body) {
            if (!(line instanceof FunctionApplicationNode)) continue;
            const settings = line.args.find(
                (part) => part instanceof ListExpressionNode
            );
            texts.set(line.start, {
                type: textOf(line.args[0]) ?? '',
                defaultValue: textOf(
                    settings?.elementList.find(
                        ({ name }) => textOf(name)?.toLowerCase() === 'default'
                    )?.value
                ),
            });
        }
    }
    return texts;
};

/** Adds what the model leaves out: exact texts and the parts from partials */
const completeModel = (
    database: Database,
    texts: Map<number, ColumnText>,
    library: ParserLibrary
): Database => {
    const completeColumn = (column: Column): Column => {
        const text = texts.get(column.token.start.offset);
        const { type, dbdefault } = column;
        return {
            ...column,
            type:
                type.args && text?.type.includes("'")
                    ? { ...type, type_name: text.type }
                    : type,
            dbdefault:
                dbdefault?.type === 'number' && text?.defaultValue
                    ? { ...dbdefault, value: text.defaultValue }
                    : dbdefault,
        };
    };

    const partials = new Map(
        database.tablePartials.map((partial) => [
            partial.name,
            { ...partial, fields: partial.fields.map(completeColumn) },
        ])
    );
    const refs = [...database.refs];
    const tables = database.tables.map((table) => {
        const completed = {
            ...table,
            fields: table.fields.map(completeColumn),
        };
        if (table.partials.length === 0) return completed;
        const result = includePartials(completed, partials, library);
        refs.push(...result.refs);
        return result.table;
    });
    return { ...database, tables, refs };
};

/**
 * Adds the partials a table names with `~`. What the table defines itself
 * wins, then what a later partial defines.
 */
const includePartials = (
    table: Table,
    partials: Map<string, TablePartial>,
    { getMultiplicities }: ParserLibrary
): { table: Table; refs: Ref[] } => {
    const injections = [...table.partials].sort((a, b) => a.order - b.order);
    const byPriority = [...injections]
        .reverse()
        .flatMap(({ name }) => partials.get(name) ?? []);

    const taken = new Set(table.fields.map(({ name }) => name));
    const included = new Map(
        byPriority.map((partial) => {
            const fields = partial.fields.filter(
                ({ name }) => !taken.has(name)
            );
            fields.forEach(({ name }) => taken.add(name));
            return [partial.name, fields];
        })
    );

    // `order` counts columns and partials alike
    const lines: Column[][] = table.fields.map((field) => [field]);
    injections.forEach(({ name, order }) =>
        lines.splice(order, 0, included.get(name) ?? [])
    );

    const refs = [...included.values()].flat().flatMap((field) =>
        field.inline_refs.map((ref): Ref => {
            const [own, other] = getMultiplicities(ref.relation)!;
            return {
                schemaName: null,
                name: null,
                token: ref.token,
                endpoints: [
                    { ...ref, relation: other },
                    {
                        schemaName: table.schemaName,
                        tableName: table.name,
                        fieldNames: [field.name],
                        relation: own,
                        token: ref.token,
                    },
                ],
            };
        })
    );

    return {
        table: {
            ...table,
            fields: lines.flat(),
            indexes: [
                ...table.indexes,
                ...byPriority.flatMap(({ indexes }) => indexes),
            ],
            checks: [
                ...table.checks,
                ...byPriority.flatMap(({ checks }) => checks),
            ],
            note: table.note ?? byPriority.find(({ note }) => note)?.note,
            headerColor:
                table.headerColor ??
                byPriority.find(({ headerColor }) => headerColor)?.headerColor,
        },
        refs,
    };
};
