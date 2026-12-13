import { AxiosError, AxiosHeaders } from 'axios';
import { getErrorMessage, getErrorStatus } from './client';

vi.mock('../auth/keycloak', () => ({ getAccessToken: vi.fn() }));

describe('API error helpers', () => {
  const headers = new AxiosHeaders();
  const withResponse = new AxiosError('Request failed', '400', { headers }, null, {
    status: 400,
    statusText: 'Bad Request',
    headers: {},
    config: { headers },
    data: { message: 'index must be an integer' },
  });

  it('uses the message sent by the API', () => {
    expect(getErrorMessage(withResponse)).toBe('index must be an integer');
    expect(getErrorStatus(withResponse)).toBe(400);
  });

  it('handles network errors', () => {
    expect(getErrorMessage(new AxiosError('Network Error'))).toBe('Unable to reach the server');
    expect(getErrorStatus(new AxiosError('Network Error'))).toBeUndefined();
  });

  it('handles unknown errors', () => {
    expect(getErrorMessage(new Error('boom'))).toBe('Unexpected error');
  });
});
