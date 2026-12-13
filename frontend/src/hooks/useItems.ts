import { useCallback, useEffect, useState } from 'react';
import * as itemsApi from '../api/items';
import { getErrorMessage, getErrorStatus, LIST_NOT_FOUND } from '../api/client';
import { notifyError, notifySuccess } from '../utils/notify';

export type ItemsState =
  | { status: 'loading' }
  | { status: 'missing' } // the user has not created its list yet
  | { status: 'error'; message: string }
  | { status: 'ready'; items: string[] };

/**
 * Loads and mutates the item list of the current user.
 * The list is always replaced by the server response, so the UI never drifts from the API.
 */
export function useItems() {
  const [state, setState] = useState<ItemsState>({ status: 'loading' });
  const [pending, setPending] = useState(false);

  // Incremented to trigger a new fetch (retry button).
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    itemsApi.fetchItems().then(
      ({ items }) => {
        if (!cancelled) setState({ status: 'ready', items });
      },
      (error: unknown) => {
        if (cancelled) return;
        setState(
          getErrorStatus(error) === LIST_NOT_FOUND
            ? { status: 'missing' }
            : { status: 'error', message: getErrorMessage(error) },
        );
      },
    );
    // Ignore the response of a request started by a previous render.
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const reload = useCallback(() => {
    setState({ status: 'loading' });
    setReloadKey((key) => key + 1);
  }, []);

  /** Runs a mutation, then updates the list and notifies the user. Returns true on success. */
  const mutate = useCallback(async (action: () => Promise<itemsApi.ItemsResponse>) => {
    setPending(true);
    try {
      const { items, message } = await action();
      setState({ status: 'ready', items });
      notifySuccess(message);
      return true;
    } catch (error) {
      notifyError(getErrorMessage(error));
      return false;
    } finally {
      setPending(false);
    }
  }, []);

  return {
    state,
    pending,
    reload,
    initList: () => mutate(itemsApi.initList),
    addItem: (item: string) => mutate(() => itemsApi.addItem(item)),
    removeItem: (index: number) => mutate(() => itemsApi.removeItem(index)),
  };
}
