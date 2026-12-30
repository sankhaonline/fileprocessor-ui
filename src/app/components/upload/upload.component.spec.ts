import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { FileProcessorService } from '../../services/file-processor.service';
import { UploadComponent } from './upload.component';

describe('UploadComponent', () => {
    let uploadFile: ReturnType<typeof vi.fn>;
    let uploadLargeFile: ReturnType<typeof vi.fn>;

    beforeEach(async () => {
        uploadFile = vi.fn();
        uploadLargeFile = vi.fn();
        await TestBed.configureTestingModule({
            imports: [UploadComponent],
            providers: [
                {
                    provide: FileProcessorService,
                    useValue: {
                        upload: uploadFile,
                        uploadLarge: uploadLargeFile
                    }
                }
            ]
        }).compileComponents();
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('accepts files larger than the direct limit for multipart upload', () => {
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

        expect(fixture.componentInstance.selectedFile).toBe(file);
        expect(fixture.componentInstance.errorMessage).toBe('');
    });

    it('rejects files larger than 1 GiB', () => {
        const fixture = TestBed.createComponent(UploadComponent);
        const input = document.createElement('input');
        const file = new File(['large'], 'too-large.csv');
        Object.defineProperty(file, 'size', { value: 1024 * 1024 * 1024 + 1 });
        Object.defineProperty(input, 'files', { value: [file] });
        const event = new Event('change');
        Object.defineProperty(event, 'target', { value: input });

        fixture.componentInstance.onFileSelected(event);

        expect(fixture.componentInstance.selectedFile).toBeUndefined();
        expect(fixture.componentInstance.errorMessage)
            .toBe('Files must be 1 GiB or smaller to upload.');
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

    it('rejects unsupported extensions and ignores an empty file selection', () => {
        const fixture = TestBed.createComponent(UploadComponent);
        const component = fixture.componentInstance;
        const input = document.createElement('input');
        const unsupportedFile = new File(['sample'], 'sample.exe');
        Object.defineProperty(input, 'files', { value: [unsupportedFile] });
        const unsupportedEvent = new Event('change');
        Object.defineProperty(unsupportedEvent, 'target', { value: input });

        component.onFileSelected(unsupportedEvent);

        expect(component.selectedFile).toBeUndefined();
        expect(component.errorMessage)
            .toBe('Choose a CSV, JSON, JSONL, or TXT file to continue.');
        expect(input.value).toBe('');

        const emptyInput = document.createElement('input');
        Object.defineProperty(emptyInput, 'files', { value: [] });
        const emptyEvent = new Event('change');
        Object.defineProperty(emptyEvent, 'target', { value: emptyInput });
        component.onFileSelected(emptyEvent);

        expect(component.selectedFile).toBeUndefined();
    });

    it('does not upload without a selected file or while an upload is active', () => {
        const fixture = TestBed.createComponent(UploadComponent);
        const component = fixture.componentInstance;

        component.upload();
        component.isUploading = true;
        component.selectedFile = new File(['sample'], 'sample.txt');
        component.upload();

        expect(uploadFile).not.toHaveBeenCalled();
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

    it('uses multipart upload for files larger than the direct limit', () => {
        vi.stubGlobal('crypto', {
            randomUUID: vi.fn().mockReturnValue('multipart-key')
        });
        uploadLargeFile.mockReturnValue(of({
            jobId: 'large-job',
            status: 'PENDING',
            correlationId: 'correlation-large'
        }));
        const component = TestBed.createComponent(UploadComponent).componentInstance;
        const file = new File(['sample'], 'large.csv');
        Object.defineProperty(file, 'size', { value: 10 * 1024 * 1024 });
        component.selectedFile = file;

        component.upload();

        expect(uploadLargeFile).toHaveBeenCalledWith(
            file,
            'multipart-key',
            expect.any(Function)
        );
        expect(uploadFile).not.toHaveBeenCalled();
        expect(component.successMessage).toContain('large-job');
    });

    it('reuses the idempotency key after a retryable active-upload response', () => {
        vi.stubGlobal('crypto', {
            randomUUID: vi.fn().mockReturnValue('upload-key')
        });
        uploadFile
            .mockReturnValueOnce(throwError(() => new HttpErrorResponse({
                status: 503,
                error: { message: 'Upload is still being prepared. Retry with the same idempotency key.' }
            })))
            .mockReturnValueOnce(of({
                jobId: 'job-123',
                status: 'PENDING',
                correlationId: 'correlation-123'
            }));
        const component = TestBed.createComponent(UploadComponent).componentInstance;
        const file = new File(['sample'], 'sample.txt');
        component.selectedFile = file;

        component.upload();
        component.upload();

        expect(uploadFile).toHaveBeenNthCalledWith(1, file, 'upload-key');
        expect(uploadFile).toHaveBeenNthCalledWith(2, file, 'upload-key');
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

    it('shows a failure response and emits no job for a failed upload', () => {
        uploadFile.mockReturnValue(of({
            jobId: 'job-failed',
            status: 'FAILED',
            correlationId: 'correlation-failed'
        }));
        vi.stubGlobal('crypto', {
            randomUUID: vi.fn().mockReturnValue('failed-key')
        });

        const fixture = TestBed.createComponent(UploadComponent);
        const component = fixture.componentInstance;
        const jobCreated = vi.fn();
        component.jobCreated.subscribe(jobCreated);
        component.selectedFile = new File(['sample'], 'sample.txt');

        component.upload();

        expect(component.isUploading).toBe(false);
        expect(component.errorMessage)
            .toBe('This upload attempt has failed. Upload again to start a new job.');
        expect(jobCreated).not.toHaveBeenCalled();
    });

    it('shows a generic upload error for a non-HTTP failure', () => {
        uploadFile.mockReturnValue(throwError(() => new Error('Network unavailable')));
        vi.stubGlobal('crypto', {
            randomUUID: vi.fn().mockReturnValue('network-key')
        });

        const fixture = TestBed.createComponent(UploadComponent);
        const component = fixture.componentInstance;
        component.selectedFile = new File(['sample'], 'sample.txt');

        component.upload();

        expect(component.isUploading).toBe(false);
        expect(component.errorMessage).toBe('Upload failed: Network unavailable');
    });

    it('renders every upload feedback state through template bindings', () => {
        uploadFile.mockReturnValue(of({
            jobId: 'job-template',
            status: 'PENDING',
            correlationId: 'correlation-template'
        }));
        vi.stubGlobal('crypto', {
            randomUUID: vi.fn().mockReturnValue('template-key')
        });
        const fixture = TestBed.createComponent(UploadComponent);
        const component = fixture.componentInstance;
        component.selectedFile = new File(['sample'], 'sample.txt');
        component.isUploading = true;
        component.errorMessage = 'Upload error';
        component.successMessage = 'Upload success';
        fixture.detectChanges();

        const element = fixture.nativeElement as HTMLElement;
        expect(element.querySelector('.file-picker-title')?.textContent)
            .toContain('sample.txt');
        expect(element.querySelector('.button-spinner')).toBeTruthy();
        expect(element.querySelector('.error-message')?.textContent)
            .toContain('Upload error');
        expect(element.querySelector('.success-message')?.textContent)
            .toContain('Upload success');

        const fileInput = element.querySelector('#file-input') as HTMLInputElement;
        fileInput.dispatchEvent(new Event('change'));

        component.isUploading = false;
        component.selectedFile = new File(['sample'], 'sample.txt');
        fixture.detectChanges();
        const uploadButton = element.querySelector('.primary-button') as HTMLButtonElement;
        uploadButton.click();

        expect(component.successMessage)
            .toContain('Job job-template is ready to track.');
    });
});
