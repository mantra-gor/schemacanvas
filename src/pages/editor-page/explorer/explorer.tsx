import React from 'react';
import { CodeXml, ListTree } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
} from '@/components/tabs/tabs';
import type { ExplorerTab } from '@/context/layout-context/layout-context';
import { useDiagram } from '@/hooks/use-diagram';
import { useLayout } from '@/hooks/use-layout';
import { CodeTab } from './code/code-tab';
import { ObjectsTab } from './objects/objects-tab';

/** What is in the diagram: as a list, or as DBML code. */
export const Explorer: React.FC = () => {
    const { t } = useTranslation();
    const { explorerTab, showExplorer } = useLayout();
    const { diagramId } = useDiagram();

    return (
        <Tabs
            value={explorerTab}
            onValueChange={(tab) => showExplorer(tab as ExplorerTab)}
            className="flex min-h-0 flex-1 flex-col"
        >
            <TabsList variant="line" className="h-10 shrink-0">
                <TabsTrigger value="objects">
                    <ListTree className="size-3.5" />
                    {t('explorer.objects')}
                </TabsTrigger>
                <TabsTrigger value="code">
                    <CodeXml className="size-3.5" />
                    {t('explorer.code')}
                </TabsTrigger>
            </TabsList>
            <TabsContent
                value="objects"
                className="mt-0 flex min-h-0 flex-1 flex-col data-[state=inactive]:hidden"
            >
                <ObjectsTab />
            </TabsContent>
            <TabsContent
                value="code"
                className="mt-0 flex min-h-0 flex-1 flex-col data-[state=inactive]:hidden"
            >
                <CodeTab key={diagramId} />
            </TabsContent>
        </Tabs>
    );
};
