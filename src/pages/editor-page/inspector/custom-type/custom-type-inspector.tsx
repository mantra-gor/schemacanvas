import React, { useMemo } from 'react';
import { Highlighter, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button/button';
import { ObjectChip } from '@/components/object-chip/object-chip';
import { Tabs, TabsList, TabsTrigger } from '@/components/tabs/tabs';
import { useDiagram } from '@/hooks/use-diagram';
import { defaultSchemas } from '@/lib/data/default-schemas';
import type { DBCustomType } from '@/lib/domain/db-custom-type';
import {
    customTypeKindToLabel,
    DBCustomTypeKind,
} from '@/lib/domain/db-custom-type';
import type { MenuEntry } from '../../top-bar/menu/menu-entries';
import { InspectorHeader } from '../parts/inspector-header';
import { InspectorBody, Section } from '../parts/inspector-layout';
import { ObjectLink } from '../parts/object-link';
import { CompositeFields } from './composite-fields';
import { EnumValues } from './enum-values';
import { getColumnsWithType } from './utils';
import { headerChip } from '../parts/styles';

const text = 'side_panel.custom_types_section.custom_type';

export interface CustomTypeInspectorProps {
    customType: DBCustomType;
}

/** The properties of an enum or a composite type, and who uses it. */
export const CustomTypeInspector: React.FC<CustomTypeInspectorProps> = ({
    customType,
}) => {
    const { t } = useTranslation();
    const {
        tables,
        databaseType,
        readonly,
        updateCustomType,
        removeCustomType,
        highlightedCustomType,
        highlightCustomTypeId,
    } = useDiagram();
    const { id, name, kind } = customType;
    const columns = useMemo(
        () => getColumnsWithType(customType, tables),
        [customType, tables]
    );

    const isHighlighted = highlightedCustomType?.id === id;
    const highlight = {
        label: t(
            isHighlighted
                ? `${text}.custom_type_actions.clear_field_highlight`
                : `${text}.custom_type_actions.highlight_fields`
        ),
        toggle: () => highlightCustomTypeId(isHighlighted ? undefined : id),
    };
    const menu: MenuEntry[] = [
        {
            type: 'action',
            label: highlight.label,
            icon: Highlighter,
            onSelect: highlight.toggle,
            disabled: columns.length === 0,
        },
    ];
    if (!readonly) {
        menu.push(
            { type: 'separator' },
            {
                type: 'action',
                label: t(`${text}.delete_custom_type`),
                icon: Trash2,
                onSelect: () => void removeCustomType(id),
                destructive: true,
            }
        );
    }

    return (
        <>
            <InspectorHeader
                icon={<ObjectChip kind="customType" className={headerChip} />}
                kind={t('add_objects.custom_type')}
                name={name}
                onRename={(name) => updateCustomType(id, { name })}
                detail={customType.schema || defaultSchemas[databaseType]}
                menu={menu}
            />
            <InspectorBody>
                <Tabs
                    value={kind}
                    onValueChange={(kind) =>
                        updateCustomType(id, { kind: kind as DBCustomTypeKind })
                    }
                >
                    <TabsList
                        aria-label={t(`${text}.kind`)}
                        className="h-8 max-md:h-11"
                    >
                        {Object.values(DBCustomTypeKind).map((kind) => (
                            <TabsTrigger
                                key={kind}
                                value={kind}
                                disabled={readonly}
                                className="flex-1 text-[13px]"
                            >
                                {customTypeKindToLabel[kind]}
                            </TabsTrigger>
                        ))}
                    </TabsList>
                </Tabs>
                {kind === DBCustomTypeKind.enum ? (
                    <EnumValues
                        values={customType.values ?? []}
                        onChange={(values) => updateCustomType(id, { values })}
                    />
                ) : (
                    <CompositeFields
                        customType={customType}
                        onChange={(fields) => updateCustomType(id, { fields })}
                    />
                )}
                <Section
                    title={t('inspector.used_by')}
                    count={columns.length}
                    action={
                        columns.length > 0 ? (
                            <Button
                                variant="ghost"
                                size="sm"
                                aria-pressed={isHighlighted}
                                className="-my-1.5 h-7 px-2 aria-pressed:bg-selected aria-pressed:text-selected-foreground max-md:h-10"
                                onClick={highlight.toggle}
                            >
                                <Highlighter className="size-3.5!" />
                                {highlight.label}
                            </Button>
                        ) : null
                    }
                >
                    {columns.length > 0 ? (
                        <ul className="-mx-1.5">
                            {columns.map(({ table, field }) => (
                                <li key={field.id}>
                                    <ObjectLink
                                        object={{ kind: 'table', id: table.id }}
                                        icon={table.isView ? 'view' : 'table'}
                                        color={table.color}
                                        label={`${table.name}.${field.name}`}
                                    />
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="text-xs text-muted-foreground">
                            {t('inspector.not_used')}
                        </p>
                    )}
                </Section>
            </InspectorBody>
        </>
    );
};
