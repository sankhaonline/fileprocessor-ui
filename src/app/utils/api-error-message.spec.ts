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
});
