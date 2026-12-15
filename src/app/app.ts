import { Component } from '@angular/core';
import { JobStatusComponent } from './components/job-status/job-status.component';
import { UploadComponent } from './components/upload/upload.component';

@Component({
  imports: [UploadComponent, JobStatusComponent],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
}
