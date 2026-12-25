import type { DBTable } from '@/lib/domain/db-table';
import { Handle, Position } from '@xyflow/react';
import React from 'react';
import { cn } from '@/lib/utils';
import type { ConnectionKind } from './table-node-field';
import { connectionDot } from './table-node-field';

export const TOP_SOURCE_HANDLE_ID_PREFIX = 'top_dep_';
export const BOTTOM_SOURCE_HANDLE_ID_PREFIX = 'bottom_dep_';
export const TARGET_DEP_PREFIX = 'target_dep_';

export interface TableNodeDependencyIndicatorProps {
    table: DBTable;
    focused: boolean;
    /** Number of dependency edges that end at this table. */
    dependencyTargetCount: number;
    connection: ConnectionKind;
    /** A dependency is dragged over this table. */
    acceptsConnection: boolean;
}

export const TableNodeDependencyIndicator: React.FC<TableNodeDependencyIndicatorProps> =
    React.memo(
        ({
            table,
            focused,
            dependencyTargetCount,
            connection,
            acceptsConnection,
        }) => {
            const sourceStyle = cn(
                'z-10',
                connectionDot,
                (!focused || connection === 'field') && 'invisible'
            );
            return (
                <>
                    {table.isView || table.isMaterializedView ? (
                        <>
                            <Handle
                                id={`${TOP_SOURCE_HANDLE_ID_PREFIX}${table.id}`}
                                className={sourceStyle}
                                position={Position.Top}
                                type="source"
                            />
                            <Handle
                                id={`${BOTTOM_SOURCE_HANDLE_ID_PREFIX}${table.id}`}
                                className={sourceStyle}
                                position={Position.Bottom}
                                type="source"
                            />
                        </>
                    ) : null}
                    {Array.from(
                        { length: dependencyTargetCount },
                        (_, index) => (
                            <Handle
                                id={`${TARGET_DEP_PREFIX}${index}_${table.id}`}
                                key={index}
                                className="invisible"
                                position={Position.Top}
                                type="target"
                            />
                        )
                    )}
                    {acceptsConnection ? (
                        <Handle
                            id={`${TARGET_DEP_PREFIX}${dependencyTargetCount}_${table.id}`}
                            className="inset-0 z-10 size-full transform-none rounded-none border-none opacity-0"
                            position={Position.Top}
                            type="target"
                        />
                    ) : null}
                </>
            );
        }
    );

TableNodeDependencyIndicator.displayName = 'TableNodeDependencyIndicator';
