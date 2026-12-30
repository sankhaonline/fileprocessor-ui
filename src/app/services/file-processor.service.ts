import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { firstValueFrom, from, Observable } from 'rxjs';
import { UploadResponse } from '../models/upload-response';
import { JobResponse } from '../models/job-response';
import { RuntimeConfigService } from './runtime-config.service';
import {
  MultipartCompletedPart,
  MultipartCompleteResponse,
  MultipartSignedPart,
  MultipartUploadSession,
} from '../models/multipart-upload';

@Injectable({
  providedIn: 'root',
})
export class FileProcessorService {
  private readonly http = inject(HttpClient);
  private readonly runtimeConfig = inject(RuntimeConfigService);

  upload(file: File, idempotencyKey: string): Observable<UploadResponse> {
    const headers = new HttpHeaders({
      'X-Idempotency-Key': idempotencyKey,
    });

    const formData = new FormData();

    formData.append('file', file);

    return this.http.post<UploadResponse>(
      this.apiUrl('/files'),
      formData,
      { headers },
    );
  }

  getJob(jobId: string): Observable<JobResponse> {
    return this.http.get<JobResponse>(
      this.apiUrl(`/jobs/${encodeURIComponent(jobId)}`),
    );
  }

  uploadLarge(
    file: File,
    idempotencyKey: string,
    onProgress?: (percent: number) => void,
  ): Observable<UploadResponse> {
    return from(this.uploadLargeFile(file, idempotencyKey, onProgress));
  }

  private async uploadLargeFile(
    file: File,
    idempotencyKey: string,
    onProgress?: (percent: number) => void,
  ): Promise<UploadResponse> {
    const headers = new HttpHeaders({
      'X-Idempotency-Key': idempotencyKey,
    });
    const backend = this.runtimeConfig.value.backend;
    const initiatePath =
      backend === 'node'
        ? '/files/multipart/initiate'
        : '/files/multipart';
    let session: MultipartUploadSession | undefined;
    const completedParts: MultipartCompletedPart[] = [];

    try {
      session = await firstValueFrom(
        this.http.post<MultipartUploadSession>(
          this.apiUrl(initiatePath),
          {
            fileName: file.name,
            fileSizeBytes: file.size,
            contentType: file.type || 'application/octet-stream',
          },
          { headers },
        ),
      );
      const partCount = session.totalParts ?? session.partCount ?? 0;
      if (!session.jobId || !partCount || !session.partSizeBytes) {
        throw new Error('The multipart upload session is invalid.');
      }

      const partNumbers = Array.from({ length: partCount }, (_, i) => i + 1);
      for (let offset = 0; offset < partNumbers.length; offset += 100) {
        const batch = partNumbers.slice(offset, offset + 100);
        const signedParts = await this.signParts(session.jobId, batch, backend);
        for (const part of signedParts) {
          const start = (part.partNumber - 1) * session.partSizeBytes;
          const end = Math.min(start + session.partSizeBytes, file.size);
          const response = await fetch(part.url || part.uploadUrl || '', {
            method: 'PUT',
            headers: {
              'Content-Type': file.type || 'application/octet-stream',
            },
            body: file.slice(start, end),
          });
          if (!response.ok) {
            throw new Error(`Uploading part ${part.partNumber} failed.`);
          }
          const eTag = response.headers.get('etag');
          if (!eTag) {
            throw new Error(
              `S3 did not return an ETag for part ${part.partNumber}.`,
            );
          }
          completedParts.push({ partNumber: part.partNumber, eTag });
          onProgress?.(Math.round((part.partNumber / partCount) * 100));
        }
      }

      return await firstValueFrom(
        this.http.post<MultipartCompleteResponse>(
          this.apiUrl(`/files/multipart/${encodeURIComponent(session.jobId)}/complete`),
          { parts: completedParts },
        ),
      );
    } catch (error) {
      if (session?.jobId) {
        try {
          await firstValueFrom(
            this.http.delete(
              this.apiUrl(`/files/multipart/${encodeURIComponent(session.jobId)}`),
            ),
          );
        } catch {
          // Preserve the original upload error; the backend reservation reaper can recover this session.
        }
      }
      throw error;
    }
  }

  private async signParts(
    jobId: string,
    partNumbers: number[],
    backend: 'java' | 'node',
  ): Promise<MultipartSignedPart[]> {
    if (backend === 'java') {
      return Promise.all(
        partNumbers.map((partNumber) =>
          firstValueFrom(
            this.http.post<MultipartSignedPart>(
              this.apiUrl(
                `/files/multipart/${encodeURIComponent(jobId)}/parts/${partNumber}`,
              ),
              null,
            ),
          ),
        ),
      );
    }

    const response = await firstValueFrom(
      this.http.post<{ parts: MultipartSignedPart[] }>(
        this.apiUrl(`/files/multipart/${encodeURIComponent(jobId)}/parts`),
        { partNumbers },
      ),
    );
    return response.parts;
  }

  private apiUrl(path: string): string {
    return `${this.runtimeConfig.value.apiBaseUrl.replace(/\/$/, '')}${path}`;
  }
}
