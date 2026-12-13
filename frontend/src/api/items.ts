import { apiClient } from './client';

export interface ItemsResponse {
  message: string;
  items: string[];
}

/** Creates the list of the current user (idempotent). */
export async function initList(): Promise<ItemsResponse> {
  const { data } = await apiClient.put<ItemsResponse>('/api/me');
  return data;
}

export async function fetchItems(): Promise<ItemsResponse> {
  const { data } = await apiClient.get<ItemsResponse>('/api/me/items');
  return data;
}

export async function addItem(item: string): Promise<ItemsResponse> {
  const { data } = await apiClient.post<ItemsResponse>('/api/me/items', { item });
  return data;
}

export async function removeItem(index: number): Promise<ItemsResponse> {
  const { data } = await apiClient.delete<ItemsResponse>(`/api/me/items/${index}`);
  return data;
}
