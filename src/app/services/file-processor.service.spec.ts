import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
    HttpTestingController,
    provideHttpClientTesting
} from '@angular/common/http/testing';
import { FileProcessorService } from './file-processor.service';

describe('FileProcessorService', () => {
    let service: FileProcessorService;
    let httpTestingController: HttpTestingController;

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(),
                provideHttpClientTesting()
            ]
        });

        service = TestBed.inject(FileProcessorService);
        httpTestingController = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
        httpTestingController.verify();
    });

    it('uses a same-origin path when requesting a job', () => {
        let responseReceived = false;
        service.getJob('job 123').subscribe(() => {
            responseReceived = true;
        });

        const jobRequest =
            httpTestingController.expectOne('/jobs/job%20123');
        expect(jobRequest.request.method).toBe('GET');
        jobRequest.flush({
            jobId: 'job 123',
            status: 'DONE',
            result: {}
        });

        expect(responseReceived).toBe(true);
    });

    it('uses the same-origin API path for job status requests', () => {
        service.getJob('job-123').subscribe();

        const jobRequest = httpTestingController.expectOne('/jobs/job-123');
        expect(jobRequest.request.method).toBe('GET');
        jobRequest.flush({
            jobId: 'job-123',
            status: 'DONE',
            result: {}
        });
    });

    it('sends the idempotency key with file uploads', () => {
        const file = new File(['sample'], 'sample.txt', {
            type: 'text/plain'
        });
        service.upload(file, 'upload-key-123').subscribe();

        const uploadRequest = httpTestingController.expectOne('/files');
        expect(uploadRequest.request.method).toBe('POST');
        expect(uploadRequest.request.headers.get('X-Idempotency-Key'))
            .toBe('upload-key-123');
        uploadRequest.flush({
            jobId: 'job-123',
            status: 'PENDING',
            correlationId: 'correlation-123'
        });
    });
});
