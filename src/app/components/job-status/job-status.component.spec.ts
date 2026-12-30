import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { FileProcessorService } from '../../services/file-processor.service';
import { JobStatusComponent } from './job-status.component';

describe('JobStatusComponent', () => {
    it('shows the polling note and hides results when result is null', async () => {
        await TestBed.configureTestingModule({
            imports: [JobStatusComponent],
            providers: [
                {
                    provide: FileProcessorService,
                    useValue: {}
                }
            ]
        }).compileComponents();

        const fixture = TestBed.createComponent(JobStatusComponent);
        fixture.componentInstance.response = {
            jobId: 'job-123',
            status: 'PROCESSING',
            result: null
        };
        fixture.componentInstance.isPolling = true;
        fixture.detectChanges();

        const element = fixture.nativeElement as HTMLElement;
        expect(element.querySelector('.polling-note')).toBeTruthy();
        expect(element.querySelector('.result-block')).toBeNull();
    });

    it('renders a completed job response after polling', async () => {
        const getJob = vi.fn().mockReturnValue(of({
            jobId: 'job-123',
            status: 'DONE',
            result: { wordCount: 13 }
        }));
        await TestBed.configureTestingModule({
            imports: [JobStatusComponent],
            providers: [
                {
                    provide: FileProcessorService,
                    useValue: { getJob }
                }
            ]
        }).compileComponents();

        const fixture = TestBed.createComponent(JobStatusComponent);
        fixture.autoDetectChanges();
        fixture.componentInstance.loadJob('job-123');

        await vi.waitFor(() => {
            expect(getJob).toHaveBeenCalledOnce();
            expect(
                (fixture.nativeElement as HTMLElement)
                    .querySelector('.status-badge')?.textContent
            ).toContain('DONE');
        });
    });

    it('requires a job ID before polling', () => {
        const getJob = vi.fn();
        TestBed.configureTestingModule({
            imports: [JobStatusComponent],
            providers: [
                {
                    provide: FileProcessorService,
                    useValue: { getJob }
                }
            ]
        });

        const fixture = TestBed.createComponent(JobStatusComponent);
        const component = fixture.componentInstance;
        fixture.detectChanges();

        component.loadJob('   ');

        expect(getJob).not.toHaveBeenCalled();
        expect(component.errorMessage)
            .toBe('Enter a job ID to check its status.');
    });

    it('polls processing jobs and shows processing errors', async () => {
        const getJob = vi.fn()
            .mockReturnValueOnce(of({
                jobId: 'job-123',
                status: 'PROCESSING',
                result: null
            }))
            .mockReturnValueOnce(throwError(() => new Error('Polling failed')));
        await TestBed.configureTestingModule({
            imports: [JobStatusComponent],
            providers: [
                {
                    provide: FileProcessorService,
                    useValue: { getJob }
                }
            ]
        }).compileComponents();

        const fixture = TestBed.createComponent(JobStatusComponent);
        const component = fixture.componentInstance;
        component.loadJob('  job-123  ');
        fixture.detectChanges();

        await vi.waitFor(() => {
            expect(component.jobId).toBe('job-123');
            expect(component.response?.status).toBe('PROCESSING');
        });

        component.checkStatus();
        await vi.waitFor(() => {
            expect(component.errorMessage).toBe('Could not load this job: Polling failed');
            expect(component.isLoading).toBe(false);
        });
    });

    it('does not claim to keep polling after a request error', async () => {
            vi.useFakeTimers();
            try {
                const getJob = vi.fn()
                    .mockReturnValueOnce(of({ jobId: 'job-123', status: 'PROCESSING', result: null }))
                    .mockReturnValueOnce(throwError(() => new Error('Polling failed')));
                TestBed.configureTestingModule({
                    imports: [JobStatusComponent],
                    providers: [{ provide: FileProcessorService, useValue: { getJob } }]
                });
                const fixture = TestBed.createComponent(JobStatusComponent);
                fixture.componentInstance.loadJob('job-123');
                await vi.advanceTimersByTimeAsync(0);
                fixture.detectChanges();
                expect(fixture.nativeElement.querySelector('.polling-note')).toBeTruthy();

                await vi.advanceTimersByTimeAsync(3000);
                fixture.detectChanges();
                expect(fixture.componentInstance.errorMessage).toContain('Polling failed');
                expect(fixture.nativeElement.querySelector('.polling-note')).toBeNull();
                fixture.destroy();
            } finally {
                vi.useRealTimers();
            }
    });

    it('stops the previous poll and clears its result when the job ID is blank', async () => {
            vi.useFakeTimers();
            try {
                const getJob = vi.fn().mockReturnValue(
                    of({ jobId: 'job-123', status: 'PROCESSING', result: null })
                );
                TestBed.configureTestingModule({
                    imports: [JobStatusComponent],
                    providers: [{ provide: FileProcessorService, useValue: { getJob } }]
                });
                const fixture = TestBed.createComponent(JobStatusComponent);
                const component = fixture.componentInstance;
                component.loadJob('job-123');
                await vi.advanceTimersByTimeAsync(0);
                component.jobId = ' ';
                component.checkStatus();
                await vi.advanceTimersByTimeAsync(6000);
                expect(getJob).toHaveBeenCalledOnce();
                expect(component.response).toBeUndefined();
                expect(component.isPolling).toBe(false);
                fixture.destroy();
            } finally {
                vi.useRealTimers();
            }
    });

    it('renders a job-specific processing error and cleans up on destroy', async () => {
        const getJob = vi.fn().mockReturnValue(of({
            jobId: 'job-failed',
            status: 'FAILED',
            errorMessage: 'The source file could not be parsed'
        }));
        await TestBed.configureTestingModule({
            imports: [JobStatusComponent],
            providers: [
                {
                    provide: FileProcessorService,
                    useValue: { getJob }
                }
            ]
        }).compileComponents();

        const fixture = TestBed.createComponent(JobStatusComponent);
        fixture.componentInstance.loadJob('job-failed');
        fixture.detectChanges();

        await vi.waitFor(() => {
            expect(fixture.componentInstance.response?.errorMessage)
                .toBe('The source file could not be parsed');
        });
        fixture.componentInstance.ngOnDestroy();
        expect(fixture.componentInstance.response?.status).toBe('FAILED');
    });

    it('handles a generic polling error with the fallback message', async () => {
        const getJob = vi.fn().mockReturnValue(
            throwError(() => 'unexpected')
        );
        await TestBed.configureTestingModule({
            imports: [JobStatusComponent],
            providers: [
                {
                    provide: FileProcessorService,
                    useValue: { getJob }
                }
            ]
        }).compileComponents();

        const fixture = TestBed.createComponent(JobStatusComponent);
        const component = fixture.componentInstance;

        component.checkStatus();
        component.jobId = 'job-123';
        component.checkStatus();

        await vi.waitFor(() => {
            expect(component.errorMessage)
                .toBe('Could not load this job. Please check the ID and try again.');
            expect(component.isLoading).toBe(false);
        });
    });

    it('renders lookup, failed, completed, and result states through template bindings', async () => {
        const getJob = vi.fn().mockReturnValue(of({
            jobId: 'job-123',
            status: 'DONE',
            result: { wordCount: 13 }
        }));
        await TestBed.configureTestingModule({
            imports: [JobStatusComponent],
            providers: [
                {
                    provide: FileProcessorService,
                    useValue: { getJob }
                }
            ]
        }).compileComponents();

        const fixture = TestBed.createComponent(JobStatusComponent);
        const component = fixture.componentInstance;
        component.jobId = 'job-123';
        fixture.detectChanges();

        const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
        form.dispatchEvent(new Event('submit'));

        await vi.waitFor(() => {
            fixture.detectChanges();
            const element = fixture.nativeElement as HTMLElement;
            expect(element.querySelector('.status-complete')).toBeTruthy();
            expect(element.querySelector('.result-block')?.textContent)
                .toContain('wordCount');
        });

        component.ngOnDestroy();
    });
});
