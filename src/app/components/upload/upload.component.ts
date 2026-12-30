import { Component, EventEmitter, Output, inject } from '@angular/core';

import { HttpErrorResponse } from '@angular/common/http';

import { FileProcessorService } from '../../services/file-processor.service';
import { getApiErrorMessage } from '../../utils/api-error-message';

@Component({
  selector: 'app-upload',
  standalone: true,
  imports: [],
  templateUrl: './upload.component.html',
})
export class UploadComponent {
  private service = inject(FileProcessorService);

  @Output()
  jobCreated = new EventEmitter<string>();

  readonly acceptedExtensions = ['csv', 'json', 'jsonl', 'txt'];

  readonly maxFileSizeBytes = 9 * 1024 * 1024;

  readonly maxLargeFileSizeBytes = 1024 * 1024 * 1024;

  selectedFile?: File;

  private idempotencyKey?: string;

  isUploading = false;

  errorMessage = '';

  successMessage = '';

  uploadProgress = 0;

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;

    this.errorMessage = '';
    this.successMessage = '';
    this.selectedFile = undefined;
    this.idempotencyKey = undefined;

    const file = input.files?.[0];
    if (file) {
      const extension = file.name.split('.').pop()?.toLowerCase();

      if (!extension || !this.acceptedExtensions.includes(extension)) {
        this.errorMessage = 'Choose a CSV, JSON, JSONL, or TXT file to continue.';
        input.value = '';
        return;
      }

      if (file.size > this.maxLargeFileSizeBytes) {
        this.errorMessage = 'Files must be 1 GiB or smaller to upload.';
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
    this.uploadProgress = 0;
    this.isUploading = true;

    const upload = this.selectedFile.size > this.maxFileSizeBytes
      ? this.service.uploadLarge(
          this.selectedFile,
          this.idempotencyKey,
          (percent) => {
            this.uploadProgress = percent;
          },
        )
      : this.service.upload(this.selectedFile, this.idempotencyKey);

    upload.subscribe({
      next: (response) => {
        this.isUploading = false;
        if (response.status === 'FAILED') {
          this.idempotencyKey = undefined;
          this.errorMessage = 'This upload attempt has failed. Upload again to start a new job.';
          return;
        }
        this.idempotencyKey = undefined;
        this.successMessage = `Your file was uploaded. Job ${response.jobId} is ready to track.`;
        this.uploadProgress = 100;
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
      },
    });
  }
}
