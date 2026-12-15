import {
    ChangeDetectorRef,
    Component,
    OnDestroy
} from '@angular/core';

import {
    JsonPipe,
    NgIf
} from '@angular/common';

import { FormsModule }
    from '@angular/forms';

import {
    timer,
    Subscription
} from 'rxjs';

import { exhaustMap } from 'rxjs/operators';

import { FileProcessorService }
    from '../../services/file-processor.service';

import { JobResponse }
    from '../../models/job-response';
import { getApiErrorMessage }
    from '../../utils/api-error-message';

@Component({
    selector: 'app-job-status',
    standalone: true,
    imports: [
        FormsModule,
        NgIf,
        JsonPipe
    ],
    templateUrl: './job-status.component.html'
})
export class JobStatusComponent
    implements OnDestroy {

    jobId = '';

    response?: JobResponse;

    isLoading = false;

    errorMessage = '';

    private pollingSubscription?:
        Subscription;

    constructor(
        private service:
        FileProcessorService,
        private changeDetector:
        ChangeDetectorRef
    ) {
    }

    loadJob(
        jobId: string
    ): void {

        this.jobId = jobId;

        this.checkStatus();
    }

    checkStatus(): void {

        const jobId = this.jobId.trim();
        if (!jobId) {
            this.errorMessage = 'Enter a job ID to check its status.';
            this.changeDetector.markForCheck();
            return;
        }

        this.stopPolling();
        this.jobId = jobId;
        this.response = undefined;
        this.errorMessage = '';
        this.isLoading = true;
        this.changeDetector.markForCheck();

        this.pollingSubscription =
            timer(0, 3000)
                .pipe(
                    exhaustMap(() => this.service.getJob(jobId))
                )
                .subscribe({
                    next: response => {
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
                    }
                });
    }

    private isTerminalStatus(status: string): boolean {
        return ['DONE', 'FAILED'].includes(status.toUpperCase());
    }

    private stopPolling(): void {

        this.pollingSubscription
            ?.unsubscribe();

        this.pollingSubscription =
            undefined;
    }

    ngOnDestroy(): void {

        this.stopPolling();
    }
}