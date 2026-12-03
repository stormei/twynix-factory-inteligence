import { BrandLogo } from '../../shared/ui/brand-logo';
import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize, TimeoutError } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DestroyRef } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { AuthSession } from './auth-session.js';
import { ApplicationSettingsStore } from '../config/application-settings.js';

@Component({
  selector: 'factory-login-page',
  imports: [BrandLogo, RouterLink, MatButtonModule, MatInputModule, ReactiveFormsModule],
  templateUrl: './login-page.html',
  styleUrl: './login-page.scss',
})
export class LoginPage {
  private readonly destroy = inject(DestroyRef);
  private readonly settings = inject(ApplicationSettingsStore);
  protected get brand() {
    return this.settings.settings().brand;
  }
  private readonly session = inject(AuthSession);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly form = new FormGroup({
    username: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  protected submit(element: HTMLFormElement): void {
    if (this.submitting()) return;
    // Password managers may fill native controls without dispatching input events.
    // Read only this submitted form; credentials remain transient in the existing auth flow.
    const fields = new FormData(element);
    const username = fields.get('username');
    const password = fields.get('password');
    this.form.setValue({
      username: typeof username === 'string' ? username : '',
      password: typeof password === 'string' ? password : '',
    });
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      const name = this.form.controls.username.invalid ? 'username' : 'password';
      (element.elements.namedItem(name) as HTMLInputElement | null)?.focus();
      return;
    }
    this.errorMessage.set(null);
    this.submitting.set(true);
    const credentials = this.form.getRawValue();

    this.session
      .login(credentials.username.trim(), credentials.password)
      .pipe(
        takeUntilDestroyed(this.destroy),
        finalize(() => this.submitting.set(false)),
      )
      .subscribe({
        next: () => {
          const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
          const destination =
            returnUrl?.startsWith('/') && !returnUrl.startsWith('//')
              ? returnUrl
              : this.session.viewerMode()
                ? '/my-assets'
                : '/overview';
          void this.router.navigateByUrl(destination);
        },
        error: (error: unknown) => this.errorMessage.set(this.describeError(error)),
      });
  }

  private describeError(error: unknown): string {
    if (error instanceof TimeoutError)
      return 'Sign in timed out. Check the proxy connection and try again.';
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0)
        return 'Could not reach TwynIX. Check the proxy connection and try again.';
      if (error.status === 401) return 'The username or password was not accepted.';
      return `Sign in failed (HTTP ${error.status}). Try again or contact your administrator.`;
    }
    return 'ThingsBoard did not return a valid sign-in response.';
  }
}
