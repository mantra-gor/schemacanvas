import type { Diagram } from '@/lib/domain/diagram';
import { APP_ROUTE } from '@/lib/app-route';
import type { DiagramChanges } from './diagram-changes';
import type { DiagramSummary } from './storage-context';
import type { StorageErrorCode } from './storage-errors';
import { StorageError } from './storage-errors';

export interface FileProblem {
    file: string;
    message: string;
}

const errorCodes: readonly string[] = [
    'unreadable_file',
    'file_error',
    'diagram_missing',
] satisfies StorageErrorCode[];

/** Asks the server of this package (server/handler.ts) */
export const apiRequest = async <T>(
    method: string,
    path: string,
    body?: unknown
): Promise<T> => {
    let response: Response;
    try {
        response = await fetch(`${APP_ROUTE}/api${path}`, {
            method,
            headers: {
                'X-SchemaCanvas': '1',
                'Content-Type': 'application/json',
            },
            body: body === undefined ? undefined : JSON.stringify(body),
        });
    } catch (error) {
        throw new StorageError('unreachable', String(error));
    }

    const answer = await response.json().catch(() => undefined);
    if (response.ok && answer !== undefined) {
        return answer as T;
    }
    if (answer === undefined) {
        // Somebody else answered, such as a proxy whose server restarts
        throw new StorageError('unreachable', `Status ${response.status}`);
    }
    throw new StorageError(
        errorCodes.includes(answer.code) ? answer.code : 'unknown',
        answer.message ?? `Status ${response.status}`
    );
};

const DIAGRAMS = '/diagrams';
const pathOf = (id: string) => `${DIAGRAMS}/${encodeURIComponent(id)}`;

const withDates = <T extends { createdAt: Date; updatedAt: Date }>(
    value: T
): T => ({
    ...value,
    createdAt: new Date(value.createdAt),
    updatedAt: new Date(value.updatedAt),
});

/** The server keeps the diagrams as files */
export const storageApi = {
    list: async (): Promise<{
        diagrams: DiagramSummary[];
        problems: FileProblem[];
    }> => {
        const { diagrams, problems } = await apiRequest<{
            diagrams: DiagramSummary[];
            problems: FileProblem[];
        }>('GET', DIAGRAMS);
        return { diagrams: diagrams.map(withDates), problems };
    },

    get: async (id: string): Promise<Diagram | undefined> => {
        const diagram = await apiRequest<Diagram | null>('GET', pathOf(id));
        return diagram ? withDates(diagram) : undefined;
    },

    add: async (diagram: Diagram): Promise<void> => {
        await apiRequest('POST', DIAGRAMS, diagram);
    },

    /** Resolves with the time of the version that was changed. */
    change: async (id: string, changes: DiagramChanges): Promise<Date> => {
        const { previousUpdatedAt } = await apiRequest<{
            previousUpdatedAt: string;
        }>('PATCH', pathOf(id), {
            ...changes,
            // JSON has no undefined, but a removed value has to arrive
            attributes: Object.fromEntries(
                Object.entries(changes.attributes).map(([key, value]) => [
                    key,
                    value ?? null,
                ])
            ),
        });
        return new Date(previousUpdatedAt);
    },

    remove: async (id: string): Promise<void> => {
        await apiRequest('DELETE', pathOf(id));
    },
};
