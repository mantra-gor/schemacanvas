import { toast } from '@/components/toast/use-toast';
import { i18n } from '@/i18n/i18n';
import type { EditorConfig } from '@/lib/domain/config';
import { compareTables, type DBTable } from '@/lib/domain/db-table';
import type { Diagram } from '@/lib/domain/diagram';
import type { DiagramFilter } from '@/lib/domain/diagram-filter/diagram-filter';
import { APP_ROUTE } from '@/lib/app-route';
import { announceDiagram, announceToThisTab } from './diagram-channel';
import type {
    DiagramChanges,
    DiagramCollectionName,
    DiagramEntity,
} from './diagram-changes';
import { applyDiagramChanges, diagramCollectionNames } from './diagram-changes';
import { copyDiagram } from './diagram-copy';
import { DiagramSaver } from './diagram-saver';
import { saveStatusStore } from './save-status-store';
import type { FileProblem } from './storage-api';
import { storageApi } from './storage-api';
import type { DiagramReadOptions, StorageContext } from './storage-context';
import { completeDiagram } from './storage-context';
import { DiagramMissingError, getStorageErrorCode } from './storage-errors';

const includeOptionByCollection: Record<
    DiagramCollectionName,
    keyof DiagramReadOptions
> = {
    tables: 'includeTables',
    relationships: 'includeRelationships',
    dependencies: 'includeDependencies',
    areas: 'includeAreas',
    customTypes: 'includeCustomTypes',
    notes: 'includeNotes',
};

const sortByName = (items: DiagramEntity[]): DiagramEntity[] =>
    (items as (DiagramEntity & { name: string })[]).sort((a, b) =>
        a.name.localeCompare(b.name)
    );

const sortCollection = (
    name: DiagramCollectionName,
    items: DiagramEntity[]
): DiagramEntity[] => {
    switch (name) {
        case 'tables':
            return (items as DBTable[]).sort(compareTables);
        case 'relationships':
        case 'customTypes':
            return sortByName(items);
        default:
            return items;
    }
};

/** The diagram with the requested collections only */
const pickCollections = (
    diagram: Diagram,
    options: DiagramReadOptions
): Diagram => {
    const result = { ...diagram };
    for (const name of diagramCollectionNames) {
        if (options[includeOptionByCollection[name]]) {
            const items: DiagramEntity[] = [...(diagram[name] ?? [])];
            Object.assign(result, { [name]: sortCollection(name, items) });
        } else {
            delete result[name];
        }
    }
    return result;
};

/**
 * What only matters to one person stays in the browser and out of the files:
 * the diagram that was open last, and which tables are hidden.
 */
const personalSetting = <T>(name: string) => {
    const key = `schemacanvas:${APP_ROUTE}:${name}`;
    return {
        read: (): T | undefined => {
            try {
                return (
                    JSON.parse(localStorage.getItem(key) ?? 'null') ?? undefined
                );
            } catch {
                return undefined;
            }
        },
        write: (value: T | undefined): void => {
            try {
                if (value === undefined) {
                    localStorage.removeItem(key);
                } else {
                    localStorage.setItem(key, JSON.stringify(value));
                }
            } catch {
                // It applies until the page is closed.
            }
        },
    };
};

const configSetting = personalSetting<EditorConfig>('config');
const filterSetting = (diagramId: string) =>
    personalSetting<DiagramFilter>(`filter:${diagramId}`);

let reportedProblems = '';

const reportProblems = (problems: FileProblem[]): void => {
    const text = problems
        .map(({ file, message }) => `${file}: ${message}`)
        .join('\n');
    // The list is read often; the same problem is reported once.
    if (text && text !== reportedProblems) {
        toast({
            title: i18n.t('storage.unreadable_files'),
            description: text,
            variant: 'destructive',
        });
    }
    reportedProblems = text;
};

/** Keeps the diagrams in the files of the project, through the server. */
export const createDiagramStorage = (): StorageContext => {
    // Every operation waits for the one before it. Writes are therefore stored
    // in the order they were made, and a read sees all earlier writes.
    let lastOperation: Promise<unknown> = Promise.resolve();
    const inOrder = <T>(operation: () => PromiseLike<T>): Promise<T> => {
        const result = lastOperation.then(operation);
        lastOperation = result.catch(() => undefined);
        return result;
    };

    /** The version of each file that this tab has read or written last */
    const knownVersions = new Map<string, number>();

    const writeChanges = async (
        diagramId: string,
        changes: DiagramChanges
    ): Promise<void> => {
        const updatedAt = changes.attributes.updatedAt ?? new Date();
        const previous = await storageApi.change(diagramId, {
            ...changes,
            attributes: { ...changes.attributes, updatedAt },
        });
        const known = knownVersions.get(diagramId);
        knownVersions.set(diagramId, updatedAt.getTime());
        // The changes were added to a version that this tab has not seen, for
        // example after a "git pull".
        if (known !== undefined && known !== previous.getTime()) {
            announceToThisTab({ type: 'saved', diagramId });
        }
    };

    const saver = new DiagramSaver({
        write: (diagramId, changes) =>
            inOrder(() => writeChanges(diagramId, changes)),
        onSaved: (diagramId) => {
            saveStatusStore.markSaved(diagramId);
            announceDiagram({ type: 'saved', diagramId });
        },
        onFailed: (diagramId, error) => {
            console.error('Saving the diagram failed', error);
            saveStatusStore.markUnsaved(diagramId, getStorageErrorCode(error));
        },
    });

    const getDiagram: StorageContext['getDiagram'] = async (
        id,
        options = {}
    ) => {
        const stored = await inOrder(() => storageApi.get(id));
        if (!stored) {
            return undefined;
        }
        knownVersions.set(id, stored.updatedAt.getTime());
        const pending = saver.getPending(id);
        return pickCollections(
            pending ? applyDiagramChanges(stored, pending) : stored,
            options
        );
    };

    const addDiagram: StorageContext['addDiagram'] = ({ diagram, filter }) =>
        saveStatusStore.track(async () => {
            await inOrder(() => storageApi.add(diagram));
            knownVersions.set(diagram.id, diagram.updatedAt.getTime());
            if (filter) {
                filterSetting(diagram.id).write(filter);
            }
        });

    const listDiagramSummaries: StorageContext['listDiagramSummaries'] =
        async () => {
            const { diagrams, problems } = await inOrder(() =>
                storageApi.list()
            );
            reportProblems(problems);
            return diagrams.sort(
                (a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()
            );
        };

    return {
        getConfig: async () => configSetting.read() ?? { defaultDiagramId: '' },

        updateConfig: async (config) =>
            configSetting.write({
                defaultDiagramId: '',
                ...configSetting.read(),
                ...config,
            }),

        getDiagramFilter: async (diagramId) => filterSetting(diagramId).read(),

        updateDiagramFilter: async (diagramId, filter) =>
            filterSetting(diagramId).write(filter),

        addDiagram,

        listDiagrams: async (options = {}) => {
            const summaries = await listDiagramSummaries();
            const diagrams = await Promise.all(
                summaries.map(({ id }) => getDiagram(id, options))
            );
            return diagrams.filter((diagram) => diagram !== undefined);
        },

        listDiagramSummaries,

        getDiagram,

        updateDiagram: async ({ id, attributes }) => {
            await saveStatusStore.track(() =>
                inOrder(() =>
                    writeChanges(id, { attributes, put: {}, remove: {} })
                )
            );
            announceDiagram({ type: 'saved', diagramId: id });
        },

        duplicateDiagram: async (id, name) => {
            const source = await getDiagram(id, completeDiagram);
            if (!source) {
                throw new DiagramMissingError(id);
            }
            const copy = copyDiagram(source, filterSetting(id).read(), name);
            await addDiagram(copy);
            return copy.diagram.id;
        },

        deleteDiagram: async (id) => {
            saver.discard(id);
            await saveStatusStore.track(() =>
                inOrder(() => storageApi.remove(id))
            );
            filterSetting(id).write(undefined);
            knownVersions.delete(id);
            // A save that was already running may have failed and come back.
            saver.discard(id);
            saveStatusStore.forget(id);
            announceDiagram({ type: 'deleted', diagramId: id });
        },

        saveDiagramChanges: (diagramId, changes) =>
            saveStatusStore.track(() => saver.save(diagramId, changes)),

        flushDiagramChanges: () => saveStatusStore.track(() => saver.flush()),
    };
};
