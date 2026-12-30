import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { UploadResponse } from '../models/upload-response';
import { JobResponse } from '../models/job-response';

@Injectable({
  providedIn: 'root',
})
export class FileProcessorService {
  private http = inject(HttpClient);

  upload(file: File, idempotencyKey: string): Observable<UploadResponse> {
    const headers = new HttpHeaders({
      'X-Idempotency-Key': idempotencyKey,
    });

    const formData = new FormData();

    formData.append('file', file);

    return this.http.post<UploadResponse>('/files', formData, { headers });
  }

  getJob(jobId: string): Observable<JobResponse> {
    return this.http.get<JobResponse>(`/jobs/${encodeURIComponent(jobId)}`);
  }
}
