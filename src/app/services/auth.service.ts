import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import Keycloak from 'keycloak-js';
import { Observable, firstValueFrom, from } from 'rxjs';

import { environment } from '../../environments/environment';
import { User } from '../models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);

  private keycloak = new Keycloak({
    url: environment.keycloak.url,
    realm: environment.keycloak.realm,
    clientId: environment.keycloak.clientId,
  });

  private accessToken = signal<string | null>(null);
  private currentUser = signal<User | null>(null);
  private deniedMessage = signal<string>('');

  readonly user = this.currentUser.asReadonly();
  readonly accessDeniedError = this.deniedMessage.asReadonly();

  readonly isAdmin = computed(() => this.currentUser()?.role?.toUpperCase() === 'ADMIN');
  readonly isLoggedIn = computed(() => this.accessToken() !== null && this.isAdmin());

  // Inicia sesión redirigiendo a Keycloak (OIDC + PKCE)
  async login(returnUrl?: string): Promise<void> {
    const targetPath = returnUrl?.startsWith('/') && !returnUrl.startsWith('//') ? returnUrl : '/';
    await this.keycloak.login({
      redirectUri: `${window.location.origin}${targetPath}`,
    });
  }

  // Renueva el access token a través de Keycloak
  refresh(): Observable<string> {
    return from(
      (async () => {
        if (!this.keycloak.authenticated) {
          throw new Error('No hay sesión activa en Keycloak');
        }
        await this.keycloak.updateToken(30);
        const token = this.keycloak.token;
        if (!token) {
          throw new Error('No se pudo renovar el token');
        }
        this.accessToken.set(token);
        return token;
      })(),
    );
  }

  // Al arrancar la app: inicializa Keycloak y comprueba que la cuenta tenga rol ADMIN
  async restoreSession(): Promise<void> {
    try {
      this.keycloak.onTokenExpired = () => {
        this.refresh().subscribe({
          error: () => this.clearSession(),
        });
      };

      const authenticated = await this.keycloak.init({
        onLoad: 'check-sso',
        pkceMethod: 'S256',
        checkLoginIframe: false,
      });

      if (!authenticated || !this.keycloak.token) {
        this.clearLocalSession();
        return;
      }

      if (!this.keycloak.hasRealmRole('ADMIN')) {
        this.clearLocalSession();
        this.deniedMessage.set('Acceso denegado: este panel es exclusivo para administradores.');
        return;
      }

      this.accessToken.set(this.keycloak.token);
      const { user } = await firstValueFrom(
        this.http.get<{ user: User }>(`${environment.apiUrl}/users/me`),
      );

      if (user?.role?.toUpperCase() !== 'ADMIN') {
        this.clearLocalSession();
        this.deniedMessage.set('Acceso denegado: este panel es exclusivo para administradores.');
        return;
      }

      this.deniedMessage.set('');
      this.currentUser.set(user);
    } catch {
      this.clearLocalSession();
    }
  }

  // Cierra la sesión en local y en Keycloak (SSO Single Logout)
  logout(): void {
    const wasAuthenticated = Boolean(this.keycloak.authenticated);
    this.clearLocalSession();
    this.deniedMessage.set('');

    if (wasAuthenticated) {
      void this.keycloak.logout({
        redirectUri: `${window.location.origin}/login`,
      });
    } else {
      void this.router.navigate(['/login']);
    }
  }

  clearLocalSession(): void {
    this.accessToken.set(null);
    this.currentUser.set(null);
  }

  clearSession(): void {
    this.clearLocalSession();
    void this.router.navigate(['/login']);
  }

  getToken(): string | null {
    return this.accessToken();
  }
}
