import { useState, type FormEvent } from 'react';
import { IoIosAdd } from 'react-icons/io';

/** Must stay in sync with the API validation. */
export const MAX_ITEM_LENGTH = 200;

interface AddItemFormProps {
  disabled?: boolean;
  /** Resolves to true when the item was added, which clears the input. */
  onAdd: (item: string) => Promise<boolean>;
}

export function AddItemForm({ disabled = false, onAdd }: AddItemFormProps) {
  const [value, setValue] = useState('');
  const trimmed = value.trim();

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!trimmed) return;
    if (await onAdd(trimmed)) setValue('');
  };

  return (
    <form className="add-item" onSubmit={handleSubmit}>
      <label htmlFor="new-item" className="visually-hidden">
        New item
      </label>
      <input
        id="new-item"
        type="text"
        placeholder="New item"
        value={value}
        maxLength={MAX_ITEM_LENGTH}
        autoComplete="off"
        onChange={(event) => setValue(event.target.value)}
      />
      <button
        type="submit"
        className="icon-button"
        aria-label="Add item"
        disabled={disabled || !trimmed}
      >
        <IoIosAdd size="2em" aria-hidden />
      </button>
    </form>
  );
}
