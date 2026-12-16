import {
    Component,
    EventEmitter,
    Output
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';

import { FileProcessorService }
    from '../../services/file-processor.service';
import { getApiErrorMessage }
    from '../../utils/api-error-message';

@Component({
    selector: 'app-upload',
    standalone: true,
    imports: [CommonModule],
    templateUrl: './upload.component.html'
})
export class UploadComponent {

    @Output()
    jobCreated =
        new EventEmitter<string>();

    readonly acceptedExtensions = ['csv', 'json', 'jsonl', 'txt'];

    readonly maxFileSizeBytes = 9 * 1024 * 1024;

    selectedFile?: File;

    private idempotencyKey?: string;

    isUploading = false;

    errorMessage = '';

    successMessage = '';

    constructor(
        private service: FileProcessorService
    ) {
    }

    onFileSelected(
        event: Event
    ): void {

        const input =
            event.target as HTMLInputElement;

        this.errorMessage = '';
        this.successMessage = '';
        this.selectedFile = undefined;
        this.idempotencyKey = undefined;

        const file = input.files?.[0];
        if (file) {
            const extension = file.name.split('.').pop()?.toLowerCase();

            if (!extension || !this.acceptedExtensions.includes(extension)) {
                this.errorMessage =
                    'Choose a CSV, JSON, JSONL, or TXT file to continue.';
                input.value = '';
                return;
            }

            if (file.size > this.maxFileSizeBytes) {
                this.errorMessage = 'Files must be 9 MiB or smaller to upload.';
                input.value = '';
                return;
            }

            this.selectedFile = file;
        }
    }

    upload(): void {

        if (!this.selectedFile || this.isUploading) {
            return;
        }

        this.idempotencyKey ??= crypto.randomUUID();
        this.errorMessage = '';
        this.successMessage = '';
        this.isUploading = true;

        this.service
            .upload(this.selectedFile, this.idempotencyKey)
            .subscribe({
                next: response => {
                    this.isUploading = false;
                    if (response.status === 'FAILED') {
                        this.idempotencyKey = undefined;
                        this.errorMessage =
                            'This upload attempt has failed. Upload again to start a new job.';
                        return;
                    }
                    this.idempotencyKey = undefined;
                    this.successMessage = `Your file was uploaded. Job ${response.jobId} is ready to track.`;
                    this.jobCreated.emit(response.jobId);
                },
                error: (error: unknown) => {
                    this.isUploading = false;
                    if (error instanceof HttpErrorResponse && error.status === 409) {
                        this.idempotencyKey = undefined;
                    }
                    const message = getApiErrorMessage(error);
                    this.errorMessage = message
                        ? `Upload failed: ${message}`
                        : 'Upload failed. Please try again.';
                }
            });
    }

}