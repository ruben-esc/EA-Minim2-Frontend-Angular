import { Component, computed, inject, input, signal } from '@angular/core';

import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  imports: [],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  private auth = inject(AuthService);

  returnUrl = input<string>();

  redirecting = signal(false);
  localError = signal('');
  error = computed(() => this.localError() || this.auth.accessDeniedError());
  hasDeniedSession = computed(() => Boolean(this.auth.accessDeniedError()));

  async login(): Promise<void> {
    if (this.redirecting()) {
      return;
    }

    this.redirecting.set(true);
    this.localError.set('');
    try {
      await this.auth.login(this.returnUrl());
    } catch {
      this.localError.set('No se pudo conectar con Keycloak para iniciar sesión.');
      this.redirecting.set(false);
    }
  }

  switchAccount(): void {
    this.auth.logout();
  }
}
