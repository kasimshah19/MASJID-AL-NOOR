import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PERMISSION_VALUES, ROLES } from '../../../config/permissions.js';
import AuthContext from '../../../context/authContext.js';
import { createMockAuthValue } from '../../../test/test-utils.jsx';
import * as settingsApi from '../../../api/settings.api.js';
import DashboardSettings from '../DashboardSettings.jsx';

vi.mock('../../../api/settings.api.js', () => ({
  getSettings: vi.fn(),
  getAdminSettingsMeta: vi.fn(),
  updateSettings: vi.fn(),
  uploadSettingsImage: vi.fn(),
  deleteSettingsImage: vi.fn(),
}));

const INITIAL_SETTINGS = {
  _id: 'settings-1',
  name: 'MASJID AL-NOOR',
  arabicName: 'مسجد النور',
  tagline: 'House of Light',
  welcomeMessage: 'Welcome to our masjid.',
  aboutText: 'About our community sanctuary.',
  establishedYear: 2001,
  openingNote: 'Open daily',
  address: '123 Noor Road',
  phone: '+91 98765 43210',
  email: 'info@masjidalnoor.com',
  whatsappNumber: '+919876543210',
  googleMapsUrl: 'https://maps.google.com/?q=Masjid+Al-Noor',
  facebookUrl: '',
  instagramUrl: '',
  youtubeUrl: '',
  heroImageUrl: '',
  photoUrl: '',
  updatedAt: '2026-12-17T10:00:00.000Z',
  updatedBy: { _id: 'admin-1', name: 'Masjid Admin' },
};

const renderPage = () => {
  const authValue = createMockAuthValue({
    user: { _id: 'admin-1', name: 'Masjid Admin', role: ROLES.ADMIN },
    permissions: PERMISSION_VALUES,
  });

  const router = createMemoryRouter(
    [
      { path: '/dashboard/settings', element: <DashboardSettings /> },
      { path: '/', element: <div>Public Home</div> },
    ],
    { initialEntries: ['/dashboard/settings'] }
  );

  return render(
    <AuthContext.Provider value={authValue}>
      <RouterProvider router={router} />
    </AuthContext.Provider>
  );
};

describe('DashboardSettings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    settingsApi.getSettings.mockResolvedValue(INITIAL_SETTINGS);
    settingsApi.getAdminSettingsMeta.mockResolvedValue({ uploadsEnabled: false });
  });

  it('validates phone, email, and social URL inline and blocks invalid submit', async () => {
    renderPage();

    const phoneInput = await screen.findByLabelText('Phone');
    const emailInput = screen.getByLabelText('Email');
    const facebookInput = screen.getByLabelText('Facebook URL');

    fireEvent.change(phoneInput, { target: { value: 'abc' } });
    fireEvent.change(emailInput, { target: { value: 'invalid-email' } });
    fireEvent.change(facebookInput, { target: { value: 'http://facebook.com/x' } });

    const saveBtn = screen.getByRole('button', { name: /save changes/i });
    await waitFor(() => expect(saveBtn).toBeEnabled());
    fireEvent.click(saveBtn);

    expect(
      await screen.findByText(/Phone must be 7-20 chars/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/Please enter a valid email address/i)).toBeInTheDocument();
    expect(screen.getByText(/Enter a valid https:\/\/ Facebook URL/i)).toBeInTheDocument();
    expect(settingsApi.updateSettings).not.toHaveBeenCalled();
  });

  it('tracks dirty fields, sends ONLY changed fields on save, maps API errors, and guards unsaved navigation', async () => {
    settingsApi.updateSettings.mockRejectedValueOnce({
      message: 'Validation failed',
      errors: [{ field: 'tagline', message: 'Tagline rejected by server' }],
    });

    renderPage();

    const taglineInput = await screen.findByLabelText('Tagline');
    const saveBtn = screen.getByRole('button', { name: /save changes/i });
    expect(saveBtn).toBeDisabled();

    fireEvent.change(taglineInput, { target: { value: 'House of Peace' } });
    await waitFor(() => expect(saveBtn).toBeEnabled());

    fireEvent.click(saveBtn);
    expect(await screen.findByText('Tagline rejected by server')).toBeInTheDocument();
    expect(settingsApi.updateSettings).toHaveBeenCalledWith({
      tagline: 'House of Peace',
    });

    settingsApi.updateSettings.mockResolvedValueOnce({
      ...INITIAL_SETTINGS,
      tagline: 'House of Peace',
    });

    fireEvent.click(saveBtn);
    expect(
      await screen.findByText(/Masjid settings saved successfully/i)
    ).toBeInTheDocument();

    // Dirty again -> check unsaved-changes guard modal
    fireEvent.change(taglineInput, { target: { value: 'Unsaved Draft' } });
    fireEvent.click(screen.getByRole('link', { name: /view public site/i }));
    expect(await screen.findByText('Unsaved changes')).toBeInTheDocument();
  });

  it('shows disabled notice when uploads are unconfigured and validates file size/type when enabled', async () => {
    renderPage();

    const notices = await screen.findAllByText(
      /Image uploads are not configured yet/i
    );
    expect(notices.length).toBe(2);

    vi.clearAllMocks();
    settingsApi.getSettings.mockResolvedValue(INITIAL_SETTINGS);
    settingsApi.getAdminSettingsMeta.mockResolvedValue({ uploadsEnabled: true });

    renderPage();
    await screen.findAllByText(/Choose Hero Image/i);

    const heroFileInput = document.querySelector('input[type="file"]');
    const badTypeFile = new File(['hello'], 'doc.txt', { type: 'text/plain' });
    fireEvent.change(heroFileInput, { target: { files: [badTypeFile] } });

    await waitFor(() => {
      expect(
        screen.getAllByText(/Only JPEG, PNG, and WebP images are allowed/i).length
      ).toBeGreaterThan(0);
    });
    expect(settingsApi.uploadSettingsImage).not.toHaveBeenCalled();

    const hugeFile = new File([new Uint8Array(6 * 1024 * 1024)], 'big.png', {
      type: 'image/png',
    });
    fireEvent.change(heroFileInput, { target: { files: [hugeFile] } });

    await waitFor(() => {
      expect(
        screen.getAllByText(/Image size must not exceed 5 MB/i).length
      ).toBeGreaterThan(0);
    });
    expect(settingsApi.uploadSettingsImage).not.toHaveBeenCalled();
  });
});
