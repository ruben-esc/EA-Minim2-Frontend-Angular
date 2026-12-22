// Direcciones de los servicios del backend y Keycloak.

export const environment = {
  production: false,
  // TODO(prod): sustituir por la URL pública de la API (ej. https://ea2-api.upc.edu)
  apiUrl: 'http://localhost:1337',
  // TODO(prod): sustituir por la URL pública de Socket.IO
  socketUrl: 'http://localhost:1337',
  keycloak: {
    // TODO(prod): sustituir por la URL pública de Keycloak en producción
    url: 'http://localhost:8080',
    realm: 'proyecto-ea',
    clientId: 'ea-backoffice',
  },
};
