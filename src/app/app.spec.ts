import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { vi } from 'vitest';
import { App } from './app';
import { By } from '@angular/platform-browser';
import { JobStatusComponent } from './components/job-status/job-status.component';
import { UploadComponent } from './components/upload/upload.component';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient()],
    })
      .compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render the file upload and job tracking workflow', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Your files');
    expect(compiled.querySelector('#file-input')).toBeTruthy();
    expect(compiled.querySelector('#job-id')).toBeTruthy();
  });

  it('connects an uploaded job to job tracking', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const jobStatus = fixture.debugElement
      .query(By.directive(JobStatusComponent))
      .componentInstance as JobStatusComponent;
    const loadJob = vi.spyOn(jobStatus, 'loadJob');
    const upload = fixture.debugElement
      .query(By.directive(UploadComponent))
      .componentInstance as UploadComponent;

    upload.jobCreated.emit('job-template');

    expect(loadJob).toHaveBeenCalledWith('job-template');
  });
});
