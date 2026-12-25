import React, { useState } from 'react';
import { ChevronRight, Eye, EyeOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { LineButton } from './line-button';

export interface TreeHeadingProps {
    lineKey: string;
    title: string;
    count: number;
    hiddenCount: number;
    level: 1 | 2;
    position: number;
    setSize: number;
    lineHeight: number;
    isOpen: boolean;
    /** While searching everything is open. */
    canToggle: boolean;
    isActive: boolean;
    /** There is no hover: what it would show is always there. */
    isPhone: boolean;
    onToggle: (key: string) => void;
    /** Missing: what is below cannot be hidden on the canvas. */
    onSetVisible?: (isVisible: boolean) => void;
    /** Buttons at the right end. */
    children?: React.ReactNode;
}

/** The heading of a section, or of a group of tables in it. */
export const TreeHeading: React.FC<TreeHeadingProps> = ({
    lineKey,
    title,
    count,
    hiddenCount,
    level,
    position,
    setSize,
    lineHeight,
    isOpen,
    canToggle,
    isActive,
    isPhone,
    onToggle,
    onSetVisible,
    children,
}) => {
    const { t } = useTranslation();
    const [isHovered, setIsHovered] = useState(false);
    const isSection = level === 1;
    const isAnyHidden = hiddenCount > 0;
    const showsEye = isAnyHidden || isHovered || isPhone;

    return (
        <div
            role="treeitem"
            aria-level={level}
            aria-posinset={position}
            aria-setsize={setSize}
            aria-expanded={isOpen}
            aria-selected={false}
            aria-label={title}
            tabIndex={isActive ? 0 : -1}
            data-key={lineKey}
            className={cn(
                'group sticky flex items-center gap-1 bg-card pr-1 pl-2 text-muted-foreground outline-hidden select-none hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-inset',
                isSection
                    ? 'top-0 z-20 text-2xs font-medium tracking-wide uppercase'
                    : 'z-10 pl-5 text-xs font-medium',
                canToggle && 'cursor-pointer'
            )}
            style={{ height: lineHeight, top: isSection ? 0 : lineHeight }}
            onClick={(event) => {
                if ((event.target as Element).closest('button')) return;
                onToggle(lineKey);
            }}
            onPointerEnter={(event) =>
                setIsHovered(event.pointerType !== 'touch')
            }
            onPointerLeave={() => setIsHovered(false)}
        >
            <ChevronRight
                aria-hidden="true"
                className={cn(
                    'size-3.5 shrink-0 transition-transform duration-150 motion-reduce:transition-none',
                    isOpen && 'rotate-90',
                    !canToggle && 'invisible'
                )}
            />
            <span className="truncate" title={isSection ? undefined : title}>
                {title}
            </span>
            <span className="ml-1 text-2xs font-normal tabular-nums">
                {isAnyHidden ? `${count - hiddenCount}/${count}` : count}
            </span>
            <span className="flex-1" />
            {onSetVisible && (showsEye || isActive) ? (
                <LineButton
                    icon={isAnyHidden ? EyeOff : Eye}
                    label={t(
                        isAnyHidden
                            ? 'explorer.show_object'
                            : 'explorer.hide_object',
                        { name: title }
                    )}
                    className={
                        showsEye
                            ? undefined
                            : 'hidden group-focus-within:inline-flex'
                    }
                    onClick={() => onSetVisible(isAnyHidden)}
                />
            ) : null}
            {children}
        </div>
    );
};
