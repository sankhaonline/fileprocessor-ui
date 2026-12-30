import { Component, inject } from '@angular/core';
import { JobStatusComponent } from './components/job-status/job-status.component';
import { UploadComponent } from './components/upload/upload.component';
import { AuthService } from './auth/auth.service';
import { RuntimeConfigService } from './services/runtime-config.service';

@Component({
  imports: [UploadComponent, JobStatusComponent],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  readonly auth = inject(AuthService);
  readonly runtimeConfig = inject(RuntimeConfigService);

  signIn(): void {
    void this.auth.login().catch((error: unknown) => {
      this.auth.errorMessage.set(
        error instanceof Error ? error.message : 'Sign-in failed.',
      );
    });
  }

  signOut(): void {
    void this.auth.logout().catch((error: unknown) => {
      this.auth.errorMessage.set(
        error instanceof Error ? error.message : 'Sign-out failed.',
      );
    });
  }
}
