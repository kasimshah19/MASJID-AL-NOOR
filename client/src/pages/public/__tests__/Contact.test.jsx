import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../test/test-utils.jsx';
import * as settingsApi from '../../../api/settings.api.js';
import Contact from '../Contact.jsx';

vi.mock('../../../api/settings.api.js', () => ({
  getSettings: vi.fn(),
}));

describe('Contact page Google Maps behavior', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders an iframe only for official Google Maps embed URLs', async () => {
    settingsApi.getSettings.mockResolvedValueOnce({
      name: 'MASJID AL-NOOR',
      arabicName: 'مسجد النور',
      googleMapsUrl: 'https://www.google.com/maps/embed?pb=!1m18!1m12',
      address: '123 Noor Road',
    });

    renderWithProviders(<Contact />);

    const iframe = await screen.findByTitle('Masjid Al-Noor Directions Map');
    expect(iframe).toHaveAttribute(
      'src',
      'https://www.google.com/maps/embed?pb=!1m18!1m12'
    );
  });

  it('renders an external Open in Google Maps link instead of an iframe for non-embed URLs', async () => {
    settingsApi.getSettings.mockResolvedValueOnce({
      name: 'MASJID AL-NOOR',
      arabicName: 'مسجد النور',
      googleMapsUrl: 'https://maps.google.com/?q=Masjid+Al-Noor',
      address: '123 Noor Road',
    });

    renderWithProviders(<Contact />);

    const link = await screen.findByRole('link', { name: /open in google maps/i });
    expect(link).toHaveAttribute('href', 'https://maps.google.com/?q=Masjid+Al-Noor');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.queryByTitle('Masjid Al-Noor Directions Map')).not.toBeInTheDocument();
  });
});
