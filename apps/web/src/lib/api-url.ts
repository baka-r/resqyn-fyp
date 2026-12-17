/** Base URL of the Resqyn API, reached server-side only (the browser talks to this web app). */
export const API_URL = (process.env.API_URL ?? 'http://localhost:4000').replace(/\/$/, '');
export const API_V1 = `${API_URL}/api/v1`;
