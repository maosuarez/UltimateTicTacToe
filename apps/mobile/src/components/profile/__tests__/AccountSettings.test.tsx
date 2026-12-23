import { act, fireEvent, render, screen } from '@testing-library/react-native';

const mockAuth = { getLinkedProviders: jest.fn(), linkIdentity: jest.fn(), updatePassword: jest.fn() };
jest.mock('../../../services/supabase.service', () => ({ isSupabaseConfigured: () => true, supabaseService: { get auth() { return mockAuth; } } }));
jest.mock('../../../services/transport/ws.service', () => ({ wsService: { disconnect: jest.fn() } }));

import { useUserStore } from '../../../stores/userStore';
import { AccountSettings } from '../AccountSettings';

const open = async (): Promise<void> => { await render(<AccountSettings userId="u1" />); await act(async () => {}); };
const press = async (text: string): Promise<void> => { await fireEvent.press(screen.getByText(text)); await act(async () => {}); };

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  mockAuth.getLinkedProviders.mockResolvedValue(['google']);
  useUserStore.setState({ session: { userId: 'u1', email: 'a@b.co' } as never, oauthPending: null, oauthError: null });
});

describe('AccountSettings', () => {
  it('shows a linked provider as connected and links the other one', async () => {
    mockAuth.linkIdentity.mockResolvedValue('signed_in');
    await open();
    expect(screen.getByText('Connected')).toBeTruthy();
    expect(screen.queryByText('Connect Google')).toBeNull();
    mockAuth.getLinkedProviders.mockResolvedValue(['google', 'github']);
    await press('Connect GitHub');
    expect(mockAuth.linkIdentity).toHaveBeenCalledWith('github');
    expect(screen.getAllByText('Connected')).toHaveLength(2);
  });

  it('says why a provider was not linked', async () => {
    mockAuth.linkIdentity.mockRejectedValue({ code: 'identity_already_exists' });
    await open();
    await press('Connect GitHub');
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getAllByText('Connected')).toHaveLength(1);
  });

  it('offers no linking while it does not know what is linked', async () => {
    mockAuth.getLinkedProviders.mockRejectedValue(new Error('offline'));
    await open();
    await press('Connect Google');
    expect(mockAuth.linkIdentity).not.toHaveBeenCalled();
  });

  it('changes the password only when it is long enough', async () => {
    mockAuth.updatePassword.mockResolvedValue(undefined);
    await open();
    await press('Change password');
    await fireEvent.changeText(screen.getByLabelText('New password'), 'short');
    await press('Save');
    expect(mockAuth.updatePassword).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('New password'), 'long enough');
    await press('Save');
    expect(mockAuth.updatePassword).toHaveBeenCalledWith('long enough');
    expect(screen.getByText('Changed')).toBeTruthy();
  });

  it('keeps the form with the reason when the server says no', async () => {
    mockAuth.updatePassword.mockRejectedValue({ code: 'same_password' });
    await open();
    await press('Change password');
    await fireEvent.changeText(screen.getByLabelText('New password'), 'long enough');
    await press('Save');
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.queryByText('Changed')).toBeNull();
  });
});
