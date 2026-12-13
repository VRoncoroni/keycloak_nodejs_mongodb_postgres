import { useItems } from '../hooks/useItems';
import { AddItemForm } from './AddItemForm';
import { ItemRow } from './ItemRow';
import { Spinner } from './Spinner';

/** Displays and edits the list of the authenticated user. */
export function ItemsPage() {
  const { state, pending, reload, initList, addItem, removeItem } = useItems();

  switch (state.status) {
    case 'loading':
      return <Spinner label="Loading your list…" />;
    case 'error':
      return (
        <div role="alert">
          <p>{state.message}</p>
          <button type="button" onClick={reload}>
            Retry
          </button>
        </div>
      );
    case 'missing':
      return (
        <button type="button" disabled={pending} onClick={() => void initList()}>
          New user: create my list
        </button>
      );
    case 'ready':
      return (
        <>
          {state.items.length === 0 ? (
            <p className="empty">Your list is empty.</p>
          ) : (
            <ul className="list" aria-label="Items">
              {state.items.map((item, index) => (
                // Items may contain duplicates: the position is part of the identity.
                <ItemRow
                  key={`${index}-${item}`}
                  name={item}
                  disabled={pending}
                  onRemove={() => void removeItem(index)}
                />
              ))}
            </ul>
          )}
          <AddItemForm disabled={pending} onAdd={addItem} />
        </>
      );
  }
}
