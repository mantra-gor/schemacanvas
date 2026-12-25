import React from 'react';
import { useTranslation } from 'react-i18next';
import { AddButton, type AddChoice } from './add-button';
import type { ObjectRow } from './object-tree';
import { sectionTexts } from './section-texts';
import { SortableRows } from './sortable-rows';
import { TreeHeading } from './tree-heading';
import {
    getRowRange,
    isOnScreen,
    type GroupLayout,
    type SectionLayout,
    type Viewport,
} from './tree-layout';
import type { ObjectActions } from './use-object-actions';

export interface TreeSectionProps {
    layout: SectionLayout;
    position: number;
    setSize: number;
    lineHeight: number;
    viewport: Viewport;
    activeKey: string | undefined;
    draggedKey: string | undefined;
    canToggle: boolean;
    isPhone: boolean;
    actions: ObjectActions;
    /** Empty: nothing can be added. */
    addChoices: AddChoice[];
    onAdd: (choice: AddChoice) => void;
    onToggle: (key: string) => void;
    onDragChange: (draggedKey: string | undefined) => void;
    renderRow: (
        row: ObjectRow,
        place: {
            top: number;
            position: number;
            setSize: number;
            level: 2 | 3;
        }
    ) => React.ReactNode;
}

/** A section with its heading. Only draws the rows that are on screen. */
export const TreeSection: React.FC<TreeSectionProps> = ({
    layout: { section, isOpen, height, groups },
    position,
    setSize,
    lineHeight,
    viewport,
    activeKey,
    draggedKey,
    canToggle,
    isPhone,
    actions,
    addChoices,
    onAdd,
    onToggle,
    onDragChange,
    renderRow,
}) => {
    const { t } = useTranslation();
    const texts = sectionTexts[section.id];
    const headingProps = { lineHeight, canToggle, isPhone, onToggle };
    const isGrouped = section.grouping !== 'none';
    const canBeHidden =
        section.count > 0 &&
        (section.id === 'tables' || section.id === 'views');

    const setVisible = (rows: ObjectRow[], isVisible: boolean) =>
        actions.setTablesVisible(
            rows.map(({ id }) => id),
            isVisible
        );

    const renderRows = (layout: GroupLayout) => {
        const { rows } = layout.group;
        const { first, end } = getRowRange(layout, lineHeight, viewport);
        return rows.map((row, index) =>
            // Without its line, the focus and a dragged object would be lost
            (index >= first && index < end) ||
            row.key === activeKey ||
            row.key === draggedKey
                ? renderRow(row, {
                      top: index * lineHeight,
                      position: index + 1,
                      setSize: rows.length,
                      level: isGrouped ? 3 : 2,
                  })
                : null
        );
    };

    return (
        <div role="none" className="relative" style={{ height }}>
            <TreeHeading
                {...headingProps}
                lineKey={section.key}
                title={t(texts.title)}
                count={section.count}
                hiddenCount={section.hiddenCount}
                level={1}
                position={position}
                setSize={setSize}
                isOpen={isOpen}
                isActive={activeKey === section.key}
                onSetVisible={
                    canBeHidden
                        ? (isVisible) =>
                              setVisible(
                                  section.groups.flatMap(({ rows }) => rows),
                                  isVisible
                              )
                        : undefined
                }
            >
                {addChoices.length > 0 ? (
                    <AddButton choices={addChoices} onChoose={onAdd} />
                ) : null}
            </TreeHeading>

            {isOpen && section.count === 0 ? (
                <p
                    className="flex items-center gap-2 pl-6 text-xs text-muted-foreground"
                    style={{ height: lineHeight }}
                >
                    {t(texts.empty)}
                    {addChoices.length > 0 ? (
                        <button
                            type="button"
                            className="rounded-sm font-medium text-link outline-hidden hover:underline focus-visible:ring-2 focus-visible:ring-ring max-md:h-full"
                            onClick={() => onAdd(addChoices[0])}
                        >
                            {addChoices[0].label}
                        </button>
                    ) : null}
                </p>
            ) : null}

            {groups.map((layout, index) => {
                const { group, rowKeys } = layout;
                const isDrawn =
                    isOnScreen(layout, viewport) || activeKey === group.key;
                return (
                    <div
                        key={group.key}
                        role="none"
                        className="relative"
                        style={{ height: layout.height }}
                    >
                        {isGrouped && isDrawn ? (
                            <TreeHeading
                                {...headingProps}
                                lineKey={group.key}
                                title={
                                    group.name ??
                                    t(`explorer.no_${section.grouping}`)
                                }
                                count={group.rows.length}
                                hiddenCount={group.hiddenCount}
                                level={2}
                                position={index + 1}
                                setSize={groups.length}
                                isOpen={layout.isOpen}
                                isActive={activeKey === group.key}
                                onSetVisible={(isVisible) =>
                                    setVisible(group.rows, isVisible)
                                }
                            />
                        ) : null}
                        {layout.isOpen ? (
                            <div
                                role="none"
                                className="absolute inset-x-0"
                                style={{ top: layout.rowsTop - layout.top }}
                            >
                                <SortableRows
                                    keys={rowKeys}
                                    onDragChange={onDragChange}
                                    onMove={(from, to) => {
                                        const row = group.rows[from];
                                        const target = group.rows[to];
                                        void actions.move(row, target.id);
                                    }}
                                >
                                    {renderRows(layout)}
                                </SortableRows>
                            </div>
                        ) : null}
                    </div>
                );
            })}
        </div>
    );
};
