import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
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
});
