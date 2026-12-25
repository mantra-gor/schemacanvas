import React from 'react';
import { Crosshair, Ellipsis, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/dropdown-menu/dropdown-menu';
import { useDiagram } from '@/hooks/use-diagram';
import { useLayout } from '@/hooks/use-layout';
import type { MenuEntry } from '../../top-bar/menu/menu-entries';
import { MenuEntries } from '../../top-bar/menu/menu-entries';
import { quietField, sectionHeading } from './styles';
import { IconButton } from './icon-button';
import { NameInput } from './name-input';

export interface InspectorHeaderProps {
    icon: React.ReactNode;
    /** What it is, for example "Table". */
    kind: string;
    name: string;
    /** Left out for what has no name of its own. */
    onRename?: (name: string) => void;
    /** A quiet line under the name, for example the schema. */
    detail?: React.ReactNode;
    onShowOnCanvas?: () => void;
    /** Buttons that only this kind of object has. */
    actions?: React.ReactNode;
    /** What else can be done with the object. */
    menu?: MenuEntry[];
}

/** Says what the panel shows, and has the actions for the object as a whole. */
export const InspectorHeader: React.FC<InspectorHeaderProps> = ({
    icon,
    kind,
    name,
    onRename,
    detail,
    onShowOnCanvas,
    actions,
    menu = [],
}) => {
    const { t } = useTranslation();
    const { readonly } = useDiagram();
    const { hideInspector } = useLayout();

    return (
        <header className="flex shrink-0 items-start gap-2.5 border-b py-2 pr-2 pl-3">
            <div className="pt-1 max-md:pt-2.5">{icon}</div>
            <div className="min-w-0 flex-1">
                <div className="flex h-7 items-center max-md:h-10">
                    <span className={`flex-1 truncate ${sectionHeading}`}>
                        {kind}
                    </span>
                    {actions}
                    {onShowOnCanvas ? (
                        <IconButton
                            icon={Crosshair}
                            label={t('side_panel.focus_on_canvas')}
                            onClick={onShowOnCanvas}
                        />
                    ) : null}
                    {menu.length > 0 ? (
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <IconButton
                                    icon={Ellipsis}
                                    label={t('side_panel.more_actions')}
                                />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                                align="end"
                                onCloseAutoFocus={(e) => {
                                    // What the menu added has the cursor
                                    if (
                                        document.activeElement !== document.body
                                    ) {
                                        e.preventDefault();
                                    }
                                }}
                            >
                                <MenuEntries entries={menu} />
                            </DropdownMenuContent>
                        </DropdownMenu>
                    ) : null}
                    <IconButton
                        icon={X}
                        label={t('top_bar.hide_inspector')}
                        onClick={hideInspector}
                    />
                </div>
                <h2 className="-ml-1.5 pr-1">
                    {onRename ? (
                        <NameInput
                            aria-label={kind}
                            placeholder={kind}
                            value={name}
                            onCommit={onRename}
                            readOnly={readonly}
                            className={`${quietField} truncate text-base font-semibold tracking-tight md:text-[15px]`}
                        />
                    ) : (
                        <span
                            title={name}
                            className="block h-8 truncate px-1.5 text-[15px] leading-8 font-semibold tracking-tight"
                        >
                            {name}
                        </span>
                    )}
                </h2>
                {detail ? (
                    <div className="truncate pr-1 pb-0.5 text-xs text-muted-foreground">
                        {detail}
                    </div>
                ) : null}
            </div>
        </header>
    );
};
