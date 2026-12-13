import { IoIosClose } from 'react-icons/io';

interface ItemRowProps {
  name: string;
  disabled?: boolean;
  onRemove: () => void;
}

export function ItemRow({ name, disabled = false, onRemove }: ItemRowProps) {
  return (
    <li className="item">
      <span className="item-name">{name}</span>
      <button
        type="button"
        className="icon-button"
        aria-label={`Remove ${name}`}
        disabled={disabled}
        onClick={onRemove}
      >
        <IoIosClose size="2em" aria-hidden />
      </button>
    </li>
  );
}
