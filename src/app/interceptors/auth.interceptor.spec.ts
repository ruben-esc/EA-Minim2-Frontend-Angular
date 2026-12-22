import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { environment } from '../../environments/environment';
import { AuthService } from '../services/auth.service';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let mockAuth: {
    getToken: ReturnType<typeof vi.fn>;
    refresh: ReturnType<typeof vi.fn>;
    logout: ReturnType<typeof vi.fn>;
  };

  const usersUrl = `${environment.apiUrl}/users`;

  beforeEach(() => {
    mockAuth = {
      getToken: vi.fn(() => 'access-1'),
      refresh: vi.fn(() => of('access-2')),
      logout: vi.fn(),
    };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: mockAuth },
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('adds the Authorization header with the Keycloak access token', () => {
    http.get(usersUrl).subscribe();

    const req = httpMock.expectOne(usersUrl);
    expect(req.request.headers.get('Authorization')).toBe('Bearer access-1');
    req.flush({});
  });

  it('renews an expired token via Keycloak and repeats the request with the new one', () => {
    let response: unknown;
    http.get(usersUrl).subscribe((res) => (response = res));

    httpMock
      .expectOne(usersUrl)
      .flush({ message: 'El token ha caducado' }, { status: 401, statusText: 'Unauthorized' });

    expect(mockAuth.refresh).toHaveBeenCalledTimes(1);

    const retry = httpMock.expectOne(usersUrl);
    expect(retry.request.headers.get('Authorization')).toBe('Bearer access-2');
    retry.flush({ data: [] });

    expect(response).toEqual({ data: [] });
    expect(mockAuth.logout).not.toHaveBeenCalled();
  });

  it('logs out when the token cannot be renewed', () => {
    mockAuth.refresh.mockReturnValueOnce(throwError(() => new Error('Refresh failed')));
    let failed = false;
    http.get(usersUrl).subscribe({ error: () => (failed = true) });

    httpMock
      .expectOne(usersUrl)
      .flush({ message: 'El token ha caducado' }, { status: 401, statusText: 'Unauthorized' });

    expect(failed).toBe(true);
    expect(mockAuth.logout).toHaveBeenCalledTimes(1);
  });

  it('logs out on any other 401 without trying to renew', () => {
    http.get(usersUrl).subscribe({ error: () => undefined });

    httpMock
      .expectOne(usersUrl)
      .flush({ message: 'Token no válido' }, { status: 401, statusText: 'Unauthorized' });

    expect(mockAuth.refresh).not.toHaveBeenCalled();
    expect(mockAuth.logout).toHaveBeenCalledTimes(1);
  });

  it('lets other errors through without touching the session', () => {
    let status = 0;
    http.get(usersUrl).subscribe({ error: (err) => (status = err.status) });

    httpMock
      .expectOne(usersUrl)
      .flush({ message: 'Necesitas el rol admin' }, { status: 403, statusText: 'Forbidden' });

    expect(status).toBe(403);
    expect(mockAuth.logout).not.toHaveBeenCalled();
  });
});
