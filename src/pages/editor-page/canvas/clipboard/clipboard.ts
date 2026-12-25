import { z } from 'zod';
import { DatabaseType } from '@/lib/domain/database-type';
import type { DBTable } from '@/lib/domain/db-table';
import { dbTableSchema } from '@/lib/domain/db-table';
import type { DBRelationship } from '@/lib/domain/db-relationship';
import { dbRelationshipSchema } from '@/lib/domain/db-relationship';
import type { DBDependency } from '@/lib/domain/db-dependency';
import { dbDependencySchema } from '@/lib/domain/db-dependency';
import type { Area } from '@/lib/domain/area';
import { areaSchema } from '@/lib/domain/area';
import type { Note } from '@/lib/domain/note';
import { noteSchema } from '@/lib/domain/note';
import type { DBCustomType } from '@/lib/domain/db-custom-type';
import { dbCustomTypeSchema } from '@/lib/domain/db-custom-type';
import type { DBField } from '@/lib/domain/db-field';
import type { DBIndex } from '@/lib/domain/db-index';
import { databaseIndexTypes } from '@/lib/domain/db-index';
import { databasesWithSchemas } from '@/lib/domain/db-schema';
import {
    databaseSupportsArrays,
    supportsCustomTypes,
} from '@/lib/domain/database-capabilities';
import { defaultSchemas } from '@/lib/data/default-schemas';
import { supportsAutoIncrementDataType } from '@/lib/data/data-types/data-types';
import { getTableRect } from '@/lib/domain/db-table';
import { getBoundingRect, type Rect } from '@/lib/utils/rect-utils';
import {
    convertDataType,
    getJsonLikeType,
    getTextLikeType,
} from './convert-data-type';

export const CLIPBOARD_FORMAT = 'schemacanvas/canvas-selection';
export const CLIPBOARD_VERSION = 1;
/** Refuse to parse clipboard text larger than this (characters). */
const MAX_CLIPBOARD_LENGTH = 50_000_000;

export interface CanvasClipboardContent {
    tables: DBTable[];
    relationships: DBRelationship[];
    dependencies: DBDependency[];
    areas: Area[];
    notes: Note[];
    customTypes: DBCustomType[];
}

export interface CanvasClipboardEnvelope extends CanvasClipboardContent {
    format: typeof CLIPBOARD_FORMAT;
    version: typeof CLIPBOARD_VERSION;
    /** Identifies one copy, so that repeated pastes can be offset further. */
    copyId: string;
    /** The diagram the content was copied from. */
    diagramId: string;
    databaseType: DatabaseType;
}

export interface CanvasSelectionIds {
    tableIds: readonly string[];
    areaIds: readonly string[];
    noteIds: readonly string[];
}

const envelopeSchema = z.object({
    format: z.literal(CLIPBOARD_FORMAT),
    version: z.literal(CLIPBOARD_VERSION),
    copyId: z.string(),
    diagramId: z.string(),
    databaseType: z.nativeEnum(DatabaseType),
    tables: z.array(dbTableSchema),
    relationships: z.array(dbRelationshipSchema),
    dependencies: z.array(dbDependencySchema),
    areas: z.array(areaSchema),
    notes: z.array(noteSchema),
    customTypes: z.array(dbCustomTypeSchema),
});

// The index schema accepts a missing type but not null.
const withoutNullIndexTypes = (table: DBTable): DBTable => ({
    ...table,
    indexes: table.indexes.map((index) => {
        if (index.type !== null) {
            return index;
        }
        const rest = { ...index };
        delete rest.type;
        return rest;
    }),
});

const typeKey = (name: string) => name.trim().toLowerCase();

/**
 * Collects the selected tables, areas and notes with the relationships and
 * dependencies whose both ends are selected, and the custom types the
 * selected columns use.
 */
export const buildClipboardEnvelope = ({
    content,
    selection,
    databaseType,
    copyId,
    diagramId,
}: {
    content: CanvasClipboardContent;
    selection: CanvasSelectionIds;
    databaseType: DatabaseType;
    copyId: string;
    diagramId: string;
}): CanvasClipboardEnvelope | null => {
    const tableIds = new Set(selection.tableIds);
    const areaIds = new Set(selection.areaIds);
    const noteIds = new Set(selection.noteIds);

    const tables = content.tables
        .filter((table) => tableIds.has(table.id))
        .map(withoutNullIndexTypes);
    const areas = content.areas.filter((area) => areaIds.has(area.id));
    const notes = content.notes.filter((note) => noteIds.has(note.id));

    if (tables.length + areas.length + notes.length === 0) {
        return null;
    }

    // The types of the columns and the types those are made of
    const typeByKey = new Map(
        content.customTypes.map((type) => [typeKey(type.name), type])
    );
    const usedTypeNames = new Set<string>();
    const addType = (name: string) => {
        const key = typeKey(name.replace(/(\s*\[\d*\])+$/, ''));
        if (usedTypeNames.has(key)) return;
        usedTypeNames.add(key);
        typeByKey.get(key)?.fields?.forEach((field) => addType(field.type));
    };
    tables.forEach((table) =>
        table.fields.forEach((field) => addType(field.type.name))
    );

    return {
        format: CLIPBOARD_FORMAT,
        version: CLIPBOARD_VERSION,
        copyId,
        diagramId,
        databaseType,
        tables,
        areas,
        notes,
        relationships: content.relationships.filter(
            (relationship) =>
                tableIds.has(relationship.sourceTableId) &&
                tableIds.has(relationship.targetTableId)
        ),
        dependencies: content.dependencies.filter(
            (dependency) =>
                tableIds.has(dependency.tableId) &&
                tableIds.has(dependency.dependentTableId)
        ),
        customTypes: content.customTypes.filter((customType) =>
            usedTypeNames.has(typeKey(customType.name))
        ),
    };
};

export const serializeClipboardEnvelope = (
    envelope: CanvasClipboardEnvelope
): string => JSON.stringify(envelope);

/** Returns null for anything that is not a valid canvas selection. */
export const parseClipboardEnvelope = (
    text: string | null | undefined
): CanvasClipboardEnvelope | null => {
    if (!text || text.length > MAX_CLIPBOARD_LENGTH) {
        return null;
    }

    const trimmed = text.trim();
    if (!trimmed.startsWith('{') || !trimmed.includes(CLIPBOARD_FORMAT)) {
        return null;
    }

    let json: unknown;
    try {
        json = JSON.parse(trimmed);
    } catch {
        return null;
    }

    const result = envelopeSchema.safeParse(json);
    return result.success ? (result.data as CanvasClipboardEnvelope) : null;
};

const COPY_SUFFIX = /(?:_copy(?:_\d+)?)$/i;
const AREA_COPY_SUFFIX = /(?: copy(?: \d+)?)$/i;

/** `users` -> `users_copy` -> `users_copy_2` ...; free names stay unchanged. */
export const getUniqueCopyName = (
    name: string,
    isUsed: (candidate: string) => boolean,
    style: 'identifier' | 'label' = 'identifier'
): string => {
    if (!isUsed(name)) {
        return name;
    }

    const [pattern, suffix] =
        style === 'identifier'
            ? [COPY_SUFFIX, '_copy']
            : [AREA_COPY_SUFFIX, ' copy'];
    const separator = style === 'identifier' ? '_' : ' ';
    const root = name.replace(pattern, '') || name;

    let candidate = `${root}${suffix}`;
    for (let number = 2; isUsed(candidate); number++) {
        candidate = `${root}${suffix}${separator}${number}`;
    }
    return candidate;
};

export interface PasteTarget {
    databaseType: DatabaseType;
    tables: readonly DBTable[];
    relationships: readonly DBRelationship[];
    areas: readonly Area[];
    notes: readonly Note[];
    customTypes: readonly DBCustomType[];
}

export interface PreparedPaste {
    tables: DBTable[];
    relationships: DBRelationship[];
    dependencies: DBDependency[];
    areas: Area[];
    notes: Note[];
    customTypes: DBCustomType[];
    /** Node ids of the pasted tables, areas and notes. */
    nodeIds: string[];
    /** Human-readable `from -> to` type conversions, one per distinct pair. */
    typeConversions: string[];
}

export const getContentBounds = (
    content: Pick<CanvasClipboardContent, 'tables' | 'areas' | 'notes'>
): Rect | null =>
    getBoundingRect([
        ...content.tables.map(getTableRect),
        ...content.areas,
        ...content.notes,
    ]);

const mapSchema = (
    schema: string | null | undefined,
    source: DatabaseType,
    target: DatabaseType
): string | null | undefined => {
    if (source === target) {
        return schema;
    }
    if (!databasesWithSchemas.includes(target)) {
        return null;
    }
    if (!schema || schema === defaultSchemas[source]) {
        return defaultSchemas[target] ?? schema ?? null;
    }
    return schema;
};

const tableKey = (schema: string | null | undefined, name: string) =>
    `${(schema ?? '').toLowerCase()}.${name.toLowerCase()}`;

/**
 * Turns clipboard content into new diagram elements: new ids everywhere,
 * names that do not collide with the target diagram, positions moved by
 * `offset`, and data types converted when the target uses another database.
 */
export const preparePaste = ({
    envelope,
    target,
    offset,
    generateId,
    now = Date.now(),
}: {
    envelope: CanvasClipboardContent & { databaseType: DatabaseType };
    target: PasteTarget;
    offset: { x: number; y: number };
    generateId: () => string;
    now?: number;
}): PreparedPaste => {
    const source = envelope.databaseType;
    const targetType = target.databaseType;
    const ids = new Map<string, string>();
    const newId = (oldId: string) => {
        let id = ids.get(oldId);
        if (!id) {
            id = generateId();
            ids.set(oldId, id);
        }
        return id;
    };
    const mapped = (oldId: string | null | undefined) =>
        oldId ? ids.get(oldId) : undefined;

    const usedTableKeys = new Set(
        target.tables.map((table) => tableKey(table.schema, table.name))
    );
    const usedIndexNames = new Set(
        target.tables.flatMap((table) =>
            table.indexes
                .filter((index) => index.name)
                .map((index) => index.name.toLowerCase())
        )
    );
    const usedAreaNames = new Set(
        target.areas.map((area) => area.name.toLowerCase())
    );
    const usedRelationshipNames = new Set(
        target.relationships.map((r) => r.name.trim().toLowerCase())
    );

    // Custom types: reuse a same-named type of the target, add missing ones
    // if the target supports them, otherwise fall back to plain types.
    const canUseCustomTypes = supportsCustomTypes(targetType);
    const targetTypeNames = new Set(
        target.customTypes.map((type) => typeKey(type.name))
    );
    const customTypes: DBCustomType[] = [];
    const customTypeKinds = new Map<string, DBCustomType['kind']>();
    for (const customType of envelope.customTypes) {
        customTypeKinds.set(typeKey(customType.name), customType.kind);
        if (
            canUseCustomTypes &&
            !targetTypeNames.has(typeKey(customType.name))
        ) {
            targetTypeNames.add(typeKey(customType.name));
            customTypes.push({
                ...customType,
                id: generateId(),
                schema: mapSchema(customType.schema, source, targetType),
            });
        }
    }

    const conversions = new Set<string>();
    const convertField = (field: DBField): DBField => {
        const customKind = customTypeKinds.get(typeKey(field.type.name));
        if (customKind) {
            if (canUseCustomTypes) {
                return field;
            }
            const type =
                customKind === 'enum'
                    ? getTextLikeType(targetType)
                    : getJsonLikeType(targetType);
            conversions.add(`${field.type.name} → ${type.name}`);
            return { ...field, type };
        }

        if (source === targetType) {
            return field;
        }

        let next: DBField = { ...field };
        const converted = convertDataType(field.type, source, targetType);
        if (converted.type.id !== field.type.id) {
            conversions.add(`${field.type.name} → ${converted.type.name}`);
        }
        next.type = converted.type;
        const attributes = converted.data?.fieldAttributes;
        if (!attributes?.hasCharMaxLength) {
            next.characterMaximumLength = null;
        }
        if (!attributes?.precision) {
            next.precision = null;
        }
        if (!attributes?.scale) {
            next.scale = null;
        }
        if (
            converted.autoIncrement &&
            supportsAutoIncrementDataType(converted.type.name)
        ) {
            next.increment = true;
        }
        if (field.isArray && !databaseSupportsArrays(targetType)) {
            const type = getJsonLikeType(targetType);
            conversions.add(`${field.type.name}[] → ${type.name}`);
            next = { ...next, isArray: false, type };
        }
        return next;
    };

    const allowedIndexTypes = databaseIndexTypes[targetType];
    const copyIndex = (
        index: DBIndex,
        fieldIds: Map<string, string>
    ): DBIndex => {
        let name = index.name;
        if (name) {
            name = getUniqueCopyName(name, (candidate) =>
                usedIndexNames.has(candidate.toLowerCase())
            );
            usedIndexNames.add(name.toLowerCase());
        }
        // The list holds what the editor offers; an import can know more
        const isKnown =
            source === targetType ||
            (index.type && allowedIndexTypes?.includes(index.type));
        const type = isKnown ? (index.type ?? undefined) : undefined;
        return {
            ...index,
            id: newId(index.id),
            name,
            type,
            fieldIds: index.fieldIds
                .map((fieldId) => fieldIds.get(fieldId))
                .filter((fieldId): fieldId is string => !!fieldId),
            createdAt: now,
        };
    };

    // Areas first, so tables can point at their copied area.
    const maxAreaOrder = Math.max(-1, ...target.areas.map((a) => a.order ?? 0));
    const areas = envelope.areas.map((area, index): Area => {
        const name = getUniqueCopyName(
            area.name,
            (candidate) => usedAreaNames.has(candidate.toLowerCase()),
            'label'
        );
        usedAreaNames.add(name.toLowerCase());
        return {
            ...area,
            id: newId(area.id),
            name,
            x: area.x + offset.x,
            y: area.y + offset.y,
            order: maxAreaOrder + 1 + index,
        };
    });

    const maxTableOrder = Math.max(
        -1,
        ...target.tables.map((table) => table.order ?? 0)
    );
    const tables = envelope.tables.map((table, index): DBTable => {
        const schema = mapSchema(table.schema, source, targetType);
        const name = getUniqueCopyName(table.name, (candidate) =>
            usedTableKeys.has(tableKey(schema, candidate))
        );
        usedTableKeys.add(tableKey(schema, name));

        const fieldIds = new Map(
            table.fields.map((field) => [field.id, newId(field.id)])
        );
        const fields = table.fields.map((field) => ({
            ...convertField(field),
            id: fieldIds.get(field.id) ?? newId(field.id),
            createdAt: now,
        }));

        return {
            ...table,
            id: newId(table.id),
            name,
            schema,
            x: table.x + offset.x,
            y: table.y + offset.y,
            fields,
            indexes: table.indexes
                .map((tableIndex) => copyIndex(tableIndex, fieldIds))
                .filter((tableIndex) => tableIndex.fieldIds.length > 0),
            checkConstraints: table.checkConstraints?.map((constraint) => ({
                ...constraint,
                id: newId(constraint.id),
                createdAt: now,
            })),
            parentAreaId: mapped(table.parentAreaId) ?? null,
            order: maxTableOrder + 1 + index,
            createdAt: now,
        };
    });
    const tableById = new Map(tables.map((table) => [table.id, table]));

    // Rows of one composite foreign key share one new name.
    const relationshipNames = new Map<string, string>();
    const relationships = envelope.relationships.flatMap(
        (relationship): DBRelationship[] => {
            const sourceTableId = mapped(relationship.sourceTableId);
            const targetTableId = mapped(relationship.targetTableId);
            const sourceFieldId = mapped(relationship.sourceFieldId);
            const targetFieldId = mapped(relationship.targetFieldId);
            if (
                !sourceTableId ||
                !targetTableId ||
                !sourceFieldId ||
                !targetFieldId
            ) {
                return [];
            }

            const trimmed = relationship.name.trim();
            const groupKey = `${trimmed.toLowerCase()}|${sourceTableId}|${targetTableId}`;
            let name = trimmed ? relationshipNames.get(groupKey) : '';
            if (name === undefined) {
                name = getUniqueCopyName(trimmed, (candidate) =>
                    usedRelationshipNames.has(candidate.toLowerCase())
                );
                usedRelationshipNames.add(name.toLowerCase());
                relationshipNames.set(groupKey, name);
            }

            return [
                {
                    ...relationship,
                    id: newId(relationship.id),
                    name,
                    sourceTableId,
                    targetTableId,
                    sourceFieldId,
                    targetFieldId,
                    sourceSchema: tableById.get(sourceTableId)?.schema,
                    targetSchema: tableById.get(targetTableId)?.schema,
                    createdAt: now,
                },
            ];
        }
    );

    const dependencies = envelope.dependencies.flatMap(
        (dependency): DBDependency[] => {
            const tableId = mapped(dependency.tableId);
            const dependentTableId = mapped(dependency.dependentTableId);
            if (!tableId || !dependentTableId) {
                return [];
            }
            return [
                {
                    ...dependency,
                    id: newId(dependency.id),
                    tableId,
                    dependentTableId,
                    schema: tableById.get(tableId)?.schema,
                    dependentSchema: tableById.get(dependentTableId)?.schema,
                    createdAt: now,
                },
            ];
        }
    );

    const maxNoteOrder = Math.max(-1, ...target.notes.map((n) => n.order ?? 0));
    const notes = envelope.notes.map(
        (note, index): Note => ({
            ...note,
            id: newId(note.id),
            x: note.x + offset.x,
            y: note.y + offset.y,
            order: maxNoteOrder + 1 + index,
        })
    );

    return {
        tables,
        relationships,
        dependencies,
        areas,
        notes,
        customTypes,
        nodeIds: [
            ...tables.map((t) => t.id),
            ...areas.map((a) => a.id),
            ...notes.map((n) => n.id),
        ],
        typeConversions: [...conversions],
    };
};
