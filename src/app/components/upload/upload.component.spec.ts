import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { FileProcessorService } from '../../services/file-processor.service';
import { UploadComponent } from './upload.component';

describe('UploadComponent', () => {
    let uploadFile: ReturnType<typeof vi.fn>;

    beforeEach(async () => {
        uploadFile = vi.fn();
        await TestBed.configureTestingModule({
            imports: [UploadComponent],
            providers: [
                {
                    provide: FileProcessorService,
                    useValue: { upload: uploadFile }
                }
            ]
        }).compileComponents();
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('rejects files larger than the API upload limit', () => {
        const fixture = TestBed.createComponent(UploadComponent);
        const input = document.createElement('input');
        const file = new File(
            [new Uint8Array(9 * 1024 * 1024 + 1)],
            'large.csv',
            { type: 'text/csv' }
        );
        Object.defineProperty(input, 'files', { value: [file] });
        const event = new Event('change');
        Object.defineProperty(event, 'target', { value: input });

        fixture.componentInstance.onFileSelected(event);

        expect(fixture.componentInstance.selectedFile).toBeUndefined();
        expect(fixture.componentInstance.errorMessage)
            .toBe('Files must be 9 MiB or smaller to upload.');
    });

    it('accepts standard JSON files', () => {
        const fixture = TestBed.createComponent(UploadComponent);
        fixture.detectChanges();

        const input = fixture.nativeElement.querySelector(
            'input[type="file"]'
        ) as HTMLInputElement;
        const file = new File(
            ['{"id":1,"name":"Ada"}'],
            'input.json',
            { type: 'application/json' }
        );
        Object.defineProperty(input, 'files', { value: [file] });
        const event = new Event('change');
        Object.defineProperty(event, 'target', { value: input });

        fixture.componentInstance.onFileSelected(event);

        expect(input.accept).toContain('.json');
        expect(fixture.componentInstance.selectedFile).toBe(file);
        expect(fixture.componentInstance.errorMessage).toBe('');
    });

    it('reuses the idempotency key when retrying the same upload', () => {
        vi.stubGlobal('crypto', {
            randomUUID: vi.fn().mockReturnValue('upload-key-123')
        });
        uploadFile
            .mockReturnValueOnce(throwError(() => new Error('Network error')))
            .mockReturnValueOnce(of({
                jobId: 'job-123',
                status: 'PENDING',
                correlationId: 'correlation-123'
            }));

        const fixture = TestBed.createComponent(UploadComponent);
        const component = fixture.componentInstance;
        const file = new File(['sample'], 'sample.txt', {
            type: 'text/plain'
        });
        component.selectedFile = file;

        component.upload();
        component.upload();

        expect(uploadFile).toHaveBeenNthCalledWith(1, file, 'upload-key-123');
        expect(uploadFile).toHaveBeenNthCalledWith(2, file, 'upload-key-123');
        expect(component.successMessage)
            .toContain('Job job-123 is ready to track.');
    });

    it('uses a fresh idempotency key after the server reports a failed prior upload', () => {
        vi.stubGlobal('crypto', {
            randomUUID: vi.fn()
                .mockReturnValueOnce('upload-key-123')
                .mockReturnValueOnce('upload-key-456')
        });
        uploadFile
            .mockReturnValueOnce(throwError(() => new HttpErrorResponse({
                status: 409,
                statusText: 'Conflict',
                error: {
                    message: 'This idempotency key belongs to a failed upload. Retry to start a new upload attempt.'
                }
            })))
            .mockReturnValueOnce(of({
                jobId: 'job-456',
                status: 'PENDING',
                correlationId: 'correlation-456'
            }));

        const fixture = TestBed.createComponent(UploadComponent);
        const component = fixture.componentInstance;
        component.selectedFile = new File(['sample'], 'sample.txt', {
            type: 'text/plain'
        });

        component.upload();
        expect(component.errorMessage)
            .toContain('Retry to start a new upload attempt.');
        component.upload();

        expect(uploadFile).toHaveBeenNthCalledWith(1, component.selectedFile, 'upload-key-123');
        expect(uploadFile).toHaveBeenNthCalledWith(2, component.selectedFile, 'upload-key-456');
        expect(component.successMessage).toContain('Job job-456 is ready to track.');
    });
});
