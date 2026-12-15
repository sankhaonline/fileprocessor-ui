import { Component } from '@angular/core';
import { UploadComponent } from './components/upload/upload.component';
import { JobStatusComponent } from './components/job-status/job-status.component';

@Component({
    selector: 'app-root',
    standalone: true,
    imports: [
        UploadComponent,
        JobStatusComponent
    ],
    templateUrl: './app.component.html'
})
export class AppComponent {
}
