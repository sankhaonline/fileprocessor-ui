import { HttpErrorResponse } from '@angular/common/http';

export function getApiErrorMessage(error: unknown): string | undefined {
    if (error instanceof HttpErrorResponse) {
        const body: unknown = error.error;
        if (
            typeof body === 'object'
            && body !== null
            && 'message' in body
            && typeof body.message === 'string'
            && body.message.trim()
        ) {
            return body.message;
        }

        return error.message || undefined;
    }

    return error instanceof Error
        ? error.message || undefined
        : undefined;
}
