// El backend local escucha en el puerto configurado por SERVER_PORT (1337 por defecto).
export const environment = {
  production: false,
  // TODO(prod): sustituir por la URL pública de la API en producción
  apiUrl: 'http://localhost:1337',
  // TODO(prod): sustituir por la URL pública de Socket.IO en producción
  socketUrl: 'http://localhost:1337',
  keycloak: {
    // TODO(prod): sustituir por la URL pública de Keycloak en producción
    url: 'http://localhost:8080',
    realm: 'proyecto-ea',
    clientId: 'ea-backoffice',
  },
};
