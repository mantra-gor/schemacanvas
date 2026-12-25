import { z } from 'zod';
import type { DBTable } from './db-table';

export enum DBCustomTypeKind {
    enum = 'enum',
    composite = 'composite',
}

export interface DBCustomTypeField {
    field: string;
    type: string;
}

export interface DBCustomType {
    id: string;
    schema?: string | null;
    name: string;
    kind: DBCustomTypeKind;
    values?: string[] | null; // For enum types
    fields?: DBCustomTypeField[] | null; // For composite types
    order?: number | null;
}

export const dbCustomTypeFieldSchema = z.object({
    field: z.string(),
    type: z.string(),
});

export const dbCustomTypeSchema: z.ZodType<DBCustomType> = z.object({
    id: z.string(),
    schema: z.string().or(z.null()).optional(),
    name: z.string(),
    kind: z.nativeEnum(DBCustomTypeKind),
    values: z.array(z.string()).or(z.null()).optional(),
    fields: z.array(dbCustomTypeFieldSchema).or(z.null()).optional(),
    order: z.number().or(z.null()).optional(),
});

interface TypedElements {
    tables: DBTable[];
    customTypes: DBCustomType[];
}

/** Renames a custom type together with the columns and types that use it */
export const renameCustomType = <T extends TypedElements>(
    diagram: T,
    id: string,
    name: string
): T => {
    const { tables, customTypes } = diagram;
    const renamed = customTypes.find((type) => type.id === id);
    if (!renamed || renamed.name === name) return diagram;

    // Two schemas can have a type of the same name
    const isRenamed = (typeName: string, schema?: string | null) => {
        const matches = customTypes.filter((type) => type.name === typeName);
        const used =
            matches.find((type) => (type.schema ?? '') === (schema ?? '')) ??
            matches[0];
        return used === renamed;
    };

    return {
        ...diagram,
        tables: tables.map((table) =>
            table.fields.some((f) => isRenamed(f.type.name, table.schema))
                ? {
                      ...table,
                      fields: table.fields.map((field) =>
                          isRenamed(field.type.name, table.schema)
                              ? { ...field, type: { id: name, name } }
                              : field
                      ),
                  }
                : table
        ),
        customTypes: customTypes.map((type) =>
            type === renamed
                ? { ...type, name }
                : type.fields?.some((f) => isRenamed(f.type, type.schema))
                  ? {
                        ...type,
                        fields: type.fields.map((field) =>
                            isRenamed(field.type, type.schema)
                                ? { ...field, type: name }
                                : field
                        ),
                    }
                  : type
        ),
    };
};

export const customTypeKindToLabel: Record<DBCustomTypeKind, string> = {
    enum: 'Enum',
    composite: 'Composite',
};
