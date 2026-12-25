export type StorageErrorCode =
    | 'unreachable'
    | 'unreadable_file'
    | 'file_error'
    | 'diagram_missing'
    | 'unknown';

export class StorageError extends Error {
    constructor(
        readonly code: StorageErrorCode,
        message: string
    ) {
        super(message);
        this.name = 'StorageError';
    }
}

export class DiagramMissingError extends StorageError {
    constructor(diagramId: string) {
        super(
            'diagram_missing',
            `Diagram ${diagramId} does not exist in storage`
        );
        this.name = 'DiagramMissingError';
    }
}

export const getStorageErrorCode = (error: unknown): StorageErrorCode =>
    error instanceof StorageError ? error.code : 'unknown';
