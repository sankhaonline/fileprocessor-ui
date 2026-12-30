import { UploadResponse } from './upload-response';

export interface MultipartUploadSession {
  jobId: string;
  partSizeBytes: number;
  partCount?: number;
  totalParts?: number;
}

export interface MultipartSignedPart {
  partNumber: number;
  url?: string;
  uploadUrl?: string;
}

export interface MultipartCompletedPart {
  partNumber: number;
  eTag: string;
}

export type MultipartCompleteResponse = UploadResponse;
