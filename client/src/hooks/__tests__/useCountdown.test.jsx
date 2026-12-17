import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import useCountdown from '../useCountdown.js';

describe('useCountdown', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      value: false,
    });
  });

  it('decrements via performance.now delta and calls onRefetch once at zero', () => {
    const onRefetch = vi.fn();
    const { result } = renderHook(() => useCountdown(5, onRefetch));

    expect(result.current).toEqual({
      hours: 0,
      minutes: 0,
      seconds: 5,
      isDone: false,
    });

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(result.current.seconds).toBe(2);
    expect(onRefetch).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(result.current).toEqual({
      hours: 0,
      minutes: 0,
      seconds: 0,
      isDone: true,
    });
    expect(onRefetch).toHaveBeenCalledTimes(1);
  });

  it('pauses interval when tab becomes hidden and calls onRefetch when visible again', () => {
    const onRefetch = vi.fn();
    const { result } = renderHook(() => useCountdown(10, onRefetch));

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(result.current.seconds).toBe(8);

    Object.defineProperty(document, 'hidden', {
      configurable: true,
      value: true,
    });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
      vi.advanceTimersByTime(4000);
    });
    // Interval was stopped while hidden, so seconds remained 8
    expect(result.current.seconds).toBe(8);
    expect(onRefetch).not.toHaveBeenCalled();

    Object.defineProperty(document, 'hidden', {
      configurable: true,
      value: false,
    });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(onRefetch).toHaveBeenCalledTimes(1);
  });
});
