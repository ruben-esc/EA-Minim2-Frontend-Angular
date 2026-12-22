import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';

import { AuthService } from '../services/auth.service';

// Mensaje con el que la API responde 401 cuando el access token ha caducado
const TOKEN_EXPIRED = 'El token ha caducado';

// Las peticiones son inmutables: para añadir una cabecera se hace una copia con clone()
function withToken(request: HttpRequest<unknown>, token: string): HttpRequest<unknown> {
  return request.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
}

// Un interceptor se ejecuta en TODAS las peticiones de HttpClient, entre el servicio y la red.
// Añade la cabecera Authorization: Bearer <token> y renueva el token vía Keycloak si caduca.
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const token = auth.getToken();

  return next(token ? withToken(request, token) : request).pipe(
    catchError((error: HttpErrorResponse) => {
      // Cualquier error que no sea 401 lo dejo pasar tal cual al componente
      if (error.status !== 401) {
        return throwError(() => error);
      }

      // 401 porque el token ha caducado: lo renuevo con Keycloak y repito la petición una vez
      if (error.error?.message === TOKEN_EXPIRED) {
        return auth.refresh().pipe(
          catchError((refreshError) => {
            auth.logout();
            return throwError(() => refreshError);
          }),
          switchMap((newToken) => next(withToken(request, newToken))),
        );
      }

      // Cualquier otro 401 (sin token, token falso...) quiere decir que no hay sesión válida
      auth.logout();
      return throwError(() => error);
    }),
  );
};
