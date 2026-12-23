import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastBanner } from '../../components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../useToastNotifications.ts';

describe('ShipperWeb useToastNotifications & ToastBanner (Rule 12)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('applies differentiated durations (5500ms error, 4500ms warning, 3500ms success) and caps at 3 toasts', () => {
    const { result } = renderHook(() => useToastNotifications());

    act(() => {
      result.current.pushToast('success', 'Saved 1');
      result.current.pushToast('info', 'Info 2');
      result.current.pushToast('warning', 'Warn 3');
      result.current.pushToast('error', 'Error 4');
    });

    expect(result.current.toasts.map((t) => t.message)).toEqual([
      'Info 2',
      'Warn 3',
      'Error 4',
    ]);

    act(() => {
      vi.advanceTimersByTime(3500);
    });
    expect(result.current.toasts.map((t) => t.message)).toEqual([
      'Warn 3',
      'Error 4',
    ]);

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.toasts.map((t) => t.message)).toEqual(['Error 4']);

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.toasts).toHaveLength(0);
  });

  it('pauses countdown on pauseToast and resumes remaining time on resumeToast', () => {
    const { result } = renderHook(() => useToastNotifications());

    act(() => {
      result.current.pushToast('success', 'Hold me');
    });
    const id = result.current.toasts[0].id;

    act(() => {
      vi.advanceTimersByTime(2000);
      result.current.pauseToast(id);
    });
    expect(result.current.toasts[0].paused).toBe(true);

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(result.current.toasts).toHaveLength(1);

    act(() => {
      result.current.resumeToast(id);
      vi.advanceTimersByTime(1600);
    });
    expect(result.current.toasts).toHaveLength(0);
  });

  it('renders alert role for error toasts and status role for warning/success/info', () => {
    render(
      <ToastBanner
        toasts={[
          { id: '1', tone: 'error', message: 'Draft conflict' },
          { id: '2', tone: 'warning', message: 'Outside region' },
        ]}
        dismissAriaLabel="Close"
        onDismiss={vi.fn()}
      />,
    );

    expect(screen.getByRole('alert').textContent).toContain('Draft conflict');
    expect(screen.getByRole('status').textContent).toContain('Outside region');
  });
});
