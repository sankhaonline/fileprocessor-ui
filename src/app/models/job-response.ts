export interface JobResponse {
    jobId: string;
    status: string;
    result?: unknown;
    errorMessage?: string | null;
}