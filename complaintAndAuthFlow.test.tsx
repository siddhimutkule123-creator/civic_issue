import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '../../src/components/ProtectedRoute';
import { AuthProvider } from '../../src/contexts/AuthContext';
import { ToastProvider } from '../../src/contexts/ToastContext';
import { PublicTrackPage } from '../../src/pages/PublicTrackPage';
import { SubmitComplaintPage } from '../../src/pages/SubmitComplaintPage';
import { AuthorityOverviewPage } from '../../src/pages/authority/AuthorityOverviewPage';
import { loadDemoState, resetDemoState, saveDemoState } from '../../src/services/demoStore';

vi.mock('../../src/firebase/config', () => ({
  useEmulators: false,
  isDemoModeEnabled: true,
  isFirebaseConfigured: false,
  getFirebaseServices: () => null,
}));

function renderWithProviders(ui: React.ReactNode, initialEntries: string[] = ['/']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <ToastProvider>
        <AuthProvider>{ui}</AuthProvider>
      </ToastProvider>
    </MemoryRouter>
  );
}

describe('CivicConnect Integration Flows', () => {
  beforeEach(() => {
    resetDemoState();
  });

  it('submits a validated complaint with image check and generates unique tracking code', async () => {
    const state = loadDemoState();
    state.currentUserId = 'demo-citizen-1';
    saveDemoState(state);

    const user = userEvent.setup({ applyAccept: false });
    renderWithProviders(<SubmitComplaintPage />);

    // Attempt uploading an invalid executable file
    const fileInput = document.getElementById('cmp-images') as HTMLInputElement;
    const badFile = new File(['bad'], 'malware.exe', { type: 'application/x-msdownload' });
    await user.upload(fileInput, badFile);
    expect(await screen.findByText(/unsupported type/i)).toBeInTheDocument();

    // Fill valid complaint form
    await user.type(
      screen.getByLabelText(/Short Issue Title/i),
      'Broken storm drain grating near School Gate'
    );
    await user.type(
      screen.getByLabelText(/Detailed Description/i),
      'Storm drain grate is missing on the north side of the main crosswalk, posing a pedestrian hazard.'
    );
    await user.type(
      screen.getByLabelText(/Street Address/i),
      '12 Park Avenue, Sector 9'
    );

    const validImage = new File([new Uint8Array(512)], 'drain.png', { type: 'image/png' });
    await user.upload(fileInput, validImage);

    await user.click(screen.getByRole('button', { name: /Submit Complaint/i }));

    expect(
      await screen.findByText(/Complaint Registered Successfully/i)
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(/CC-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}/).length
    ).toBeGreaterThanOrEqual(1);
  });

  it('blocks citizens from accessing the Authority Portal', async () => {
    const state = loadDemoState();
    state.currentUserId = 'demo-citizen-1';
    saveDemoState(state);

    renderWithProviders(
      <Routes>
        <Route
          path="/authority"
          element={
            <ProtectedRoute allowedRoles={['officer', 'admin']}>
              <AuthorityOverviewPage />
            </ProtectedRoute>
          }
        />
      </Routes>,
      ['/authority']
    );

    expect(await screen.findByText(/Access Restricted/i)).toBeInTheDocument();
  });

  it('renders public tracking details without exposing citizen PII', async () => {
    renderWithProviders(
      <Routes>
        <Route path="/track/:trackingCode" element={<PublicTrackPage />} />
      </Routes>,
      ['/track/CC-7A2F-91C4-E08B']
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Deep pothole near Connaught Outer Circle crosswalk/i)
      ).toBeInTheDocument();
    });

    // Ensure citizen email / phone / internal notes are never rendered publicly
    expect(screen.queryByText(/citizen.demo@civicconnect.local/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Barricades placed around crater/i)).not.toBeInTheDocument();
  });
});
