import { ChangeDetectorRef, Component, OnDestroy, inject } from '@angular/core';

import { JsonPipe } from '@angular/common';

import { FormsModule } from '@angular/forms';

import { timer, Subscription } from 'rxjs';

import { exhaustMap } from 'rxjs/operators';

import { FileProcessorService } from '../../services/file-processor.service';

import { JobResponse } from '../../models/job-response';
import { getApiErrorMessage } from '../../utils/api-error-message';

@Component({
  selector: 'app-job-status',
  standalone: true,
  imports: [FormsModule, JsonPipe],
  templateUrl: './job-status.component.html',
})
export class JobStatusComponent implements OnDestroy {
  private service = inject(FileProcessorService);
  private changeDetector = inject(ChangeDetectorRef);

  jobId = '';

  response?: JobResponse;

  isLoading = false;

  isPolling = false;

  errorMessage = '';

  private pollingSubscription?: Subscription;

  loadJob(jobId: string): void {
    this.jobId = jobId;

    this.checkStatus();
  }

  checkStatus(): void {
    const jobId = this.jobId.trim();
    if (!jobId) {
      this.stopPolling();
      this.response = undefined;
      this.isLoading = false;
      this.errorMessage = 'Enter a job ID to check its status.';
      this.changeDetector.markForCheck();
      return;
    }

    this.stopPolling();
    this.jobId = jobId;
    this.response = undefined;
    this.errorMessage = '';
    this.isLoading = true;
    this.isPolling = true;
    this.changeDetector.markForCheck();

    this.pollingSubscription = timer(0, 3000)
      .pipe(exhaustMap(() => this.service.getJob(jobId)))
      .subscribe({
        next: (response) => {
          this.response = response;
          this.isLoading = false;

          if (this.isTerminalStatus(response.status)) {
            this.stopPolling();
          }
          this.changeDetector.markForCheck();
        },
        error: (error: unknown) => {
          this.isLoading = false;
          const message = getApiErrorMessage(error);
          this.errorMessage = message
            ? `Could not load this job: ${message}`
            : 'Could not load this job. Please check the ID and try again.';
          this.stopPolling();
          this.changeDetector.markForCheck();
        },
      });
  }

  private isTerminalStatus(status: string): boolean {
    return ['DONE', 'FAILED'].includes(status.toUpperCase());
  }

  private stopPolling(): void {
    this.pollingSubscription?.unsubscribe();

    this.pollingSubscription = undefined;
    this.isPolling = false;
  }

  ngOnDestroy(): void {
    this.stopPolling();
  }
}
