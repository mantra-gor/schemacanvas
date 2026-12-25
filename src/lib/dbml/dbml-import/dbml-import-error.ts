export interface DBMLError {
    message: string;
    line: number;
    column: number;
}

/** A problem at a place in the text that the editor can mark */
export class DBMLValidationError extends Error {
    public readonly dbmlError: DBMLError;

    constructor(message: string, line: number, column: number = 1) {
        super(message);
        this.name = 'DBMLValidationError';
        this.dbmlError = { message, line, column };
    }
}

export const parseDBMLError = (error: unknown): DBMLError | null =>
    error instanceof DBMLValidationError ? error.dbmlError : null;
