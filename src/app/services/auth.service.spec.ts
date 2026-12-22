import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { environment } from '../../environments/environment';
import { User } from '../models';
import { AuthService } from './auth.service';

interface KeycloakMock {
  authenticated: boolean;
  token?: string;
  onTokenExpired?: () => void;
  init: ReturnType<typeof vi.fn>;
  login: ReturnType<typeof vi.fn>;
  logout: ReturnType<typeof vi.fn>;
  updateToken: ReturnType<typeof vi.fn>;
  hasRealmRole: ReturnType<typeof vi.fn>;
}

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;
  let keycloakMock: KeycloakMock;

  const adminUser: User = {
    _id: 'u1',
    name: 'Admin',
    email: 'admin@backoffice.com',
    role: 'ADMIN',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);

    keycloakMock = {
      authenticated: false,
      token: undefined,
      init: vi.fn(),
      login: vi.fn().mockResolvedValue(undefined),
      logout: vi.fn().mockResolvedValue(undefined),
      updateToken: vi.fn(),
      hasRealmRole: vi.fn(),
    };
    (service as unknown as { keycloak: KeycloakMock }).keycloak = keycloakMock;
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('starts without a session', () => {
    expect(service.user()).toBeNull();
    expect(service.isLoggedIn()).toBe(false);
    expect(service.getToken()).toBeNull();
  });

  it('restoreSession() loads /users/me when Keycloak authenticates an ADMIN', async () => {
    keycloakMock.init.mockResolvedValueOnce(true);
    keycloakMock.authenticated = true;
    keycloakMock.token = 'kc-access-1';
    keycloakMock.hasRealmRole.mockReturnValueOnce(true);

    const promise = service.restoreSession();
    await Promise.resolve();
    await Promise.resolve();

    httpMock.expectOne(`${environment.apiUrl}/users/me`).flush({ user: adminUser });
    await promise;

    expect(service.getToken()).toBe('kc-access-1');
    expect(service.user()).toEqual(adminUser);
    expect(service.isAdmin()).toBe(true);
    expect(service.isLoggedIn()).toBe(true);
    expect(service.accessDeniedError()).toBe('');
  });

  it('restoreSession() denies access when Keycloak user lacks ADMIN role', async () => {
    keycloakMock.init.mockResolvedValueOnce(true);
    keycloakMock.authenticated = true;
    keycloakMock.token = 'kc-user-token';
    keycloakMock.hasRealmRole.mockReturnValueOnce(false);

    await service.restoreSession();

    httpMock.expectNone(`${environment.apiUrl}/users/me`);
    expect(service.isLoggedIn()).toBe(false);
    expect(service.getToken()).toBeNull();
    expect(service.accessDeniedError()).toContain('Acceso denegado');
  });

  it('refresh() updates token via Keycloak', async () => {
    keycloakMock.authenticated = true;
    keycloakMock.updateToken.mockImplementationOnce(async () => {
      keycloakMock.token = 'kc-access-2';
      return true;
    });

    const newToken = await firstValueFrom(service.refresh());

    expect(keycloakMock.updateToken).toHaveBeenCalledWith(30);
    expect(newToken).toBe('kc-access-2');
    expect(service.getToken()).toBe('kc-access-2');
  });

  it('refresh() fails when there is no active Keycloak session', async () => {
    keycloakMock.authenticated = false;

    await expect(firstValueFrom(service.refresh())).rejects.toThrow('No hay sesión activa');
  });

  it('logout() clears local session and triggers Keycloak logout when authenticated', () => {
    keycloakMock.authenticated = true;
    service.logout();

    expect(service.user()).toBeNull();
    expect(service.getToken()).toBeNull();
    expect(keycloakMock.logout).toHaveBeenCalledWith({
      redirectUri: `${window.location.origin}/login`,
    });
  });

  it('logout() navigates to /login when not authenticated in Keycloak', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    keycloakMock.authenticated = false;

    service.logout();

    expect(keycloakMock.logout).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith(['/login']);
  });
});
