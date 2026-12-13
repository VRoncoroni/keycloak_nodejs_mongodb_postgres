import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AddItemForm, MAX_ITEM_LENGTH } from './AddItemForm';

describe('AddItemForm', () => {
  it('submits the trimmed value with Enter and clears the input on success', async () => {
    const onAdd = vi.fn().mockResolvedValue(true);
    render(<AddItemForm onAdd={onAdd} />);
    const input = screen.getByLabelText('New item');

    await userEvent.type(input, '  milk  {Enter}');

    expect(onAdd).toHaveBeenCalledWith('milk');
    expect(input).toHaveValue('');
  });

  it('keeps the value when adding fails', async () => {
    const onAdd = vi.fn().mockResolvedValue(false);
    render(<AddItemForm onAdd={onAdd} />);

    await userEvent.type(screen.getByLabelText('New item'), 'milk');
    await userEvent.click(screen.getByRole('button', { name: 'Add item' }));

    expect(screen.getByLabelText('New item')).toHaveValue('milk');
  });

  it('disables the button for blank values', async () => {
    render(<AddItemForm onAdd={vi.fn()} />);
    const button = screen.getByRole('button', { name: 'Add item' });
    expect(button).toBeDisabled();

    await userEvent.type(screen.getByLabelText('New item'), '   ');
    expect(button).toBeDisabled();
  });

  it('limits the length of the input', () => {
    render(<AddItemForm onAdd={vi.fn()} />);
    expect(screen.getByLabelText('New item')).toHaveAttribute('maxLength', `${MAX_ITEM_LENGTH}`);
  });
});
