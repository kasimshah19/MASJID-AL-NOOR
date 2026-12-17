import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import api from '../../../api/axios.js';
import { resetColdStartForTest } from '../../../utils/coldStart.js';
import ColdStartBanner from '../ColdStartBanner.jsx';

describe('ColdStartBanner & Axios cold-start detection', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetColdStartForTest();
  });

  afterEach(() => {
    resetColdStartForTest();
    vi.useRealTimers();
  });

  it('shows waking notice after 4 seconds of pending first request and disappears upon response', () => {
    render(<ColdStartBanner />);

    const reqInterceptor = api.interceptors.request.handlers[0].fulfilled;
    const resInterceptor = api.interceptors.response.handlers[0].fulfilled;

    act(() => {
      reqInterceptor({ url: '/settings' });
    });

    // Not visible before 4s
    act(() => {
      vi.advanceTimersByTime(3900);
    });
    expect(screen.queryByText(/Server is waking up/i)).not.toBeInTheDocument();

    // Visible once initial request exceeds 4s
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.getByText(/Server is waking up/i)).toBeInTheDocument();

    // Disappears on server response
    act(() => {
      resInterceptor({ data: { ok: true } });
    });
    expect(screen.queryByText(/Server is waking up/i)).not.toBeInTheDocument();

    // Subsequent requests after initial load never show the cold-start banner again
    act(() => {
      reqInterceptor({ url: '/announcements' });
      vi.advanceTimersByTime(5000);
    });
    expect(screen.queryByText(/Server is waking up/i)).not.toBeInTheDocument();
  });
});
