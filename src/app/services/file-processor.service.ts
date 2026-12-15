import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, shareReplay, switchMap, map } from 'rxjs';
import { UploadResponse } from '../models/upload-response';
import { JobResponse } from '../models/job-response';

interface RuntimeConfig {
    apiUrl: string;
}

@Injectable({
    providedIn: 'root'
})
export class FileProcessorService {

    private readonly apiUrl$: Observable<string>;

    constructor(
        private http: HttpClient
    ) {
        this.apiUrl$ = this.http
            .get<RuntimeConfig>('/runtime-config.json')
            .pipe(
                map(config => {
                    if (
                        !config
                        || typeof config.apiUrl !== 'string'
                        || !config.apiUrl.trim()
                    ) {
                        throw new Error('Runtime configuration must provide a non-empty apiUrl.');
                    }

                    return config.apiUrl.trim().replace(/\/+$/, '');
                }),
                shareReplay({ bufferSize: 1, refCount: false })
            );
    }

    upload(
        file: File,
        idempotencyKey: string
    ): Observable<UploadResponse> {

        const headers = new HttpHeaders({
            'X-Idempotency-Key': idempotencyKey
        });

        const formData = new FormData();

        formData.append(
            'file',
            file
        );

        return this.apiUrl$.pipe(
            switchMap(apiUrl =>
                this.http.post<UploadResponse>(
                    `${apiUrl}/files`,
                    formData,
                    { headers }
                )
            )
        );
    }

    getJob(
        jobId: string
    ): Observable<JobResponse> {

        return this.apiUrl$.pipe(
            switchMap(apiUrl =>
                this.http.get<JobResponse>(
                    `${apiUrl}/jobs/${encodeURIComponent(jobId)}`
                )
            )
        );
    }
}