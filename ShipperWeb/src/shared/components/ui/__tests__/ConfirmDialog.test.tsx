// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConfirmDialog } from '../ConfirmDialog.tsx';

afterEach(cleanup);

describe('ConfirmDialog', () => {
  it('centers actions and requires an explicit choice when dismissal is disabled', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(
      <ConfirmDialog
        open
        dismissible={false}
        title="Local edits"
        description="Using the saved version discards local edits."
        confirmLabel="Resume"
        cancelLabel="Use saved version"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );
    const dialog = screen.getByRole('alertdialog');
    expect(screen.getByRole('button', { name: 'Resume' }).parentElement?.className).toContain(
      'justify-center',
    );
    fireEvent.click(dialog);
    fireEvent.keyDown(window, { code: 'Escape' });
    expect(onCancel).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
    expect(onConfirm).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Use saved version' }));
    expect(onCancel).toHaveBeenCalledOnce();
  });

  it('allows dismissal for ordinary confirmations', () => {
    const onCancel = vi.fn();
    render(
      <ConfirmDialog
        open
        title="Confirm"
        description="Continue?"
        confirmLabel="Continue"
        cancelLabel="Cancel"
        onConfirm={vi.fn()}
        onCancel={onCancel}
      />,
    );
    fireEvent.keyDown(window, { code: 'Escape' });
    expect(onCancel).toHaveBeenCalledOnce();
  });
});
