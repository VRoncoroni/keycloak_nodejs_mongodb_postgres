import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import * as itemsApi from '../api/items';
import { notifyError, notifySuccess } from '../utils/notify';
import { ItemsPage } from './ItemsPage';

vi.mock('../api/items');
vi.mock('../utils/notify');
// The real module would instantiate the Keycloak adapter.
vi.mock('../auth/keycloak', () => ({ getAccessToken: vi.fn() }));

const api = vi.mocked(itemsApi);

function httpError(status: number, message: string) {
  const headers = new AxiosHeaders();
  return new AxiosError(message, String(status), { headers }, null, {
    status,
    statusText: '',
    headers: {},
    config: { headers },
    data: { message },
  });
}

describe('ItemsPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('renders the items of the user', async () => {
    api.fetchItems.mockResolvedValue({ message: 'ok', items: ['milk', 'eggs'] });
    render(<ItemsPage />);

    const list = await screen.findByRole('list', { name: 'Items' });
    expect(
      within(list)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['milk', 'eggs']);
  });

  it('offers to create the list when it does not exist', async () => {
    api.fetchItems.mockRejectedValue(httpError(404, 'List not found'));
    api.initList.mockResolvedValue({ message: 'List created', items: [] });
    render(<ItemsPage />);

    await userEvent.click(await screen.findByRole('button', { name: /create my list/i }));

    expect(api.initList).toHaveBeenCalledOnce();
    expect(await screen.findByText('Your list is empty.')).toBeInTheDocument();
    expect(notifySuccess).toHaveBeenCalledWith('List created');
  });

  it('adds an item and displays the list returned by the API', async () => {
    api.fetchItems.mockResolvedValue({ message: 'ok', items: ['milk'] });
    api.addItem.mockResolvedValue({ message: 'Item added', items: ['milk', 'eggs'] });
    render(<ItemsPage />);

    await userEvent.type(await screen.findByLabelText('New item'), 'eggs{Enter}');

    expect(api.addItem).toHaveBeenCalledWith('eggs');
    expect(await screen.findByText('eggs')).toBeInTheDocument();
    expect(notifySuccess).toHaveBeenCalledWith('Item added');
  });

  it('removes the item at the clicked position', async () => {
    api.fetchItems.mockResolvedValue({ message: 'ok', items: ['milk', 'eggs'] });
    api.removeItem.mockResolvedValue({ message: 'Item removed', items: ['milk'] });
    render(<ItemsPage />);

    await userEvent.click(await screen.findByRole('button', { name: 'Remove eggs' }));

    expect(api.removeItem).toHaveBeenCalledWith(1);
    await waitFor(() => expect(screen.queryByText('eggs')).not.toBeInTheDocument());
  });

  it('shows the API error message when a mutation fails', async () => {
    api.fetchItems.mockResolvedValue({ message: 'ok', items: [] });
    api.addItem.mockRejectedValue(httpError(400, 'item must not be empty'));
    render(<ItemsPage />);

    await userEvent.type(await screen.findByLabelText('New item'), 'x{Enter}');

    await waitFor(() => expect(notifyError).toHaveBeenCalledWith('item must not be empty'));
  });

  it('shows an error with a retry button when loading fails', async () => {
    api.fetchItems
      .mockRejectedValueOnce(new AxiosError('Network Error'))
      .mockResolvedValueOnce({ message: 'ok', items: ['milk'] });
    render(<ItemsPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to reach the server');
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('milk')).toBeInTheDocument();
  });
});
