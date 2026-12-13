import axios from 'axios';
import { getAccessToken } from '../auth/keycloak';
import { config } from '../config';

/** HTTP client for the items API. A fresh access token is attached to every request. */
export const apiClient = axios.create({
  baseURL: config.apiUrl,
  timeout: 10_000,
  headers: { 'Content-Type': 'application/json' },
});

apiClient.interceptors.request.use(async (request) => {
  request.headers.Authorization = `Bearer ${await getAccessToken()}`;
  return request;
});

/** Status returned by the API when the user has not created its list yet. */
export const LIST_NOT_FOUND = 404;

/** Extracts a user friendly message from any error thrown by the API client. */
export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError<{ message?: string }>(error)) {
    if (error.response?.data?.message) return error.response.data.message;
    if (!error.response) return 'Unable to reach the server';
  }
  return 'Unexpected error';
}

/** HTTP status of an API error, if any. */
export function getErrorStatus(error: unknown): number | undefined {
  return axios.isAxiosError(error) ? error.response?.status : undefined;
}
