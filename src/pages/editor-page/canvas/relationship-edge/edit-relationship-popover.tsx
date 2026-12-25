import React, { useCallback, useRef } from 'react';
import {
    ArrowLeftRight,
    ArrowRight,
    SlidersHorizontal,
    Trash2,
} from 'lucide-react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useClickAway } from 'react-use';
import { floatingPanel } from '@/components/styles';
import { useCanvas } from '@/hooks/use-canvas';
import { useDiagram } from '@/hooks/use-diagram';
import { useForeignKeyEditor } from '@/hooks/use-foreign-key-editor';
import { useLayout } from '@/hooks/use-layout';
import type {
    DBRelationship,
    RelationshipType,
} from '@/lib/domain/db-relationship';
import { determineRelationshipType } from '@/lib/domain/db-relationship';
import { cn } from '@/lib/utils';
import { ToolButton } from '../tools/tool-button';
import { RelationshipTypeButtons } from './relationship-type-buttons';

export interface EditRelationshipPopoverProps {
    anchorPosition: { x: number; y: number };
    relationship: DBRelationship;
}

const relationshipTypes: RelationshipType[] = [
    'one_to_one',
    'one_to_many',
    'many_to_one',
    'many_to_many',
];

const actionButton = 'size-8 pointer-coarse:size-10';

/** The place of the click, or the middle if it is not known. */
const toLength = (position: number, middle: string) =>
    Number.isFinite(position) ? `${position}px` : middle;

export const EditRelationshipPopover: React.FC<
    EditRelationshipPopoverProps
> = ({ anchorPosition, relationship }) => {
    const popoverRef = useRef<HTMLDivElement>(null);
    const { t } = useTranslation();
    const { closeRelationshipPopover } = useCanvas();
    const { inspect } = useLayout();
    const { getTable, removeRelationships, readonly } = useDiagram();
    const { members, setCardinality, switchTables } =
        useForeignKeyEditor(relationship);

    useClickAway(popoverRef, closeRelationshipPopover);

    const currentType = determineRelationshipType(relationship);

    const openInInspector = useCallback(() => {
        inspect({ kind: 'relationship', id: relationship.id });
        closeRelationshipPopover();
    }, [inspect, relationship.id, closeRelationshipPopover]);

    const remove = useCallback(() => {
        removeRelationships(members.map((member) => member.id));
        closeRelationshipPopover();
    }, [removeRelationships, members, closeRelationshipPopover]);

    return createPortal(
        <div
            ref={popoverRef}
            role="dialog"
            aria-label={t('canvas.edit_relationship')}
            className={cn(floatingPanel, 'fixed w-76 p-2 text-[13px]')}
            style={{
                // Below the click, but never beyond the edges of the window
                left: `clamp(0.5rem, ${toLength(anchorPosition.x, '50vw')}, 100vw - 19.5rem)`,
                top: `clamp(0.5rem, ${toLength(anchorPosition.y, '50dvh')} + 0.75rem, 100dvh - 8.5rem)`,
            }}
        >
            <div className="flex items-center gap-1">
                <div className="min-w-0 flex-1 pl-1">
                    <div className="truncate font-medium">
                        {relationship.name}
                    </div>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <span className="truncate">
                            {getTable(relationship.sourceTableId)?.name}
                        </span>
                        <ArrowRight className="size-3 shrink-0" />
                        <span className="truncate">
                            {getTable(relationship.targetTableId)?.name}
                        </span>
                        {members.length > 1 ? (
                            <span className="shrink-0">
                                {`· ${t('canvas.composite_columns', {
                                    count: members.length,
                                })}`}
                            </span>
                        ) : null}
                    </div>
                </div>
                <ToolButton
                    label={t(
                        'side_panel.refs_section.relationship.switch_tables'
                    )}
                    className={actionButton}
                    disabled={readonly}
                    onClick={() => void switchTables()}
                >
                    <ArrowLeftRight />
                </ToolButton>
                <ToolButton
                    label={t('canvas.open_in_side_panel')}
                    className={actionButton}
                    onClick={openInInspector}
                >
                    <SlidersHorizontal />
                </ToolButton>
                <ToolButton
                    label={t('canvas.delete_relationship')}
                    className={cn(
                        actionButton,
                        'text-danger hover:bg-danger/10 hover:text-danger'
                    )}
                    disabled={readonly}
                    onClick={remove}
                >
                    <Trash2 />
                </ToolButton>
            </div>
            <div className="mt-2">
                <RelationshipTypeButtons
                    types={relationshipTypes}
                    value={currentType}
                    disabled={readonly}
                    onChange={(type) => {
                        if (type !== currentType) void setCardinality(type);
                    }}
                />
            </div>
        </div>,
        document.body
    );
};
