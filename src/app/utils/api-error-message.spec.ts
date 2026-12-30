import { HttpErrorResponse } from '@angular/common/http';
import { getApiErrorMessage } from './api-error-message';

describe('getApiErrorMessage', () => {
    it('prefers the backend message in an HTTP error response', () => {
        const error = new HttpErrorResponse({
            status: 413,
            error: {
                status: 413,
                message: 'File exceeds the maximum upload size'
            }
        });

        expect(getApiErrorMessage(error))
            .toBe('File exceeds the maximum upload size');
    });

    it('falls back to the HTTP error message when the response has no message', () => {
        const error = new HttpErrorResponse({
            status: 503,
            error: {}
        });

        expect(getApiErrorMessage(error))
            .toBe(error.message);
    });

    it('returns a plain Error message and ignores non-error values', () => {
        expect(getApiErrorMessage(new Error('Connection reset')))
            .toBe('Connection reset');
        expect(getApiErrorMessage({ message: 'not an error object' }))
            .toBeUndefined();
        expect(getApiErrorMessage('unexpected'))
            .toBeUndefined();
    });

    it('ignores empty or non-string backend messages', () => {
        const emptyMessage = new HttpErrorResponse({
            status: 500,
            error: { message: '   ' }
        });
        const numericMessage = new HttpErrorResponse({
            status: 500,
            error: { message: 123 }
        });

        expect(getApiErrorMessage(emptyMessage)).toBe(emptyMessage.message);
        expect(getApiErrorMessage(numericMessage)).toBe(numericMessage.message);
    });
});
