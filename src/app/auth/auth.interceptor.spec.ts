import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';

describe('authInterceptor', () => {
  let http: HttpClient;
  let controller: HttpTestingController;
  const getAccessToken = vi.fn();

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { getAccessToken } },
      ],
    });
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    controller.verify();
    getAccessToken.mockReset();
  });

  it('attaches a bearer token to API requests', async () => {
    getAccessToken.mockResolvedValue('access-token');

    http.get('/jobs/job-1').subscribe();
    await Promise.resolve();

    const request = controller.expectOne('/jobs/job-1');
    expect(request.request.headers.get('Authorization'))
      .toBe('Bearer access-token');
    request.flush({});
  });

  it('leaves requests unchanged when no token exists', async () => {
    getAccessToken.mockResolvedValue(undefined);

    http.get('/jobs/job-1').subscribe();
    await Promise.resolve();

    const request = controller.expectOne('/jobs/job-1');
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush({});
  });
});
