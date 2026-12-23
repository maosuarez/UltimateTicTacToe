import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { defaultAvatarId } from '@ultimate-tricki/ui/avatars';

const mockProfile = { checkUsernameAvailable: jest.fn(), updateProfile: jest.fn() };
jest.mock('../../../services/supabase.service', () => ({
  isSupabaseConfigured: () => true,
  supabaseService: { get profile() { return mockProfile; } },
}));

import { useUserStore } from '../../../stores/userStore';
import { EditProfileSheet } from '../EditProfileSheet';

const onClose = jest.fn();
const onSaved = jest.fn();
const open = (avatarUrl: string | null = null) => render(<EditProfileSheet visible userId="u1" username="nova" avatarUrl={avatarUrl} onClose={onClose} onSaved={onSaved} />);
const figures = () => screen.getAllByRole('radio');
const save = async (): Promise<void> => { await fireEvent.press(screen.getByText('Save')); await act(async () => {}); };
const rename = async (name: string): Promise<void> => { await fireEvent.changeText(screen.getByLabelText('Username'), name); };

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  mockProfile.checkUsernameAvailable.mockResolvedValue(true);
  mockProfile.updateProfile.mockResolvedValue({});
  useUserStore.setState({ session: { userId: 'u1', email: 'a@b.co' } as never });
});

describe('EditProfileSheet', () => {
  it('offers 24 figures and marks the starting one of the account', async () => {
    await open();
    expect(figures()).toHaveLength(24);
    const chosen = figures().filter((b) => b.props.accessibilityState.checked);
    expect(chosen.map((b) => b.props.accessibilityLabel.toLowerCase())).toEqual([defaultAvatarId('u1')]);
  });

  it('saves name and figure together, and only on Save', async () => {
    await open('preset:owl');
    await fireEvent.press(screen.getByLabelText('Knight'));
    await rename(' vega ');
    expect(mockProfile.updateProfile).not.toHaveBeenCalled();
    await save();
    expect(mockProfile.updateProfile.mock.calls).toEqual([['u1', { username: 'vega' }], ['u1', { avatarUrl: 'preset:knight' }]]);
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('writes nothing when nothing changed', async () => {
    await open();
    await save();
    expect(mockProfile.updateProfile).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it('says why a name cannot be used and stays open', async () => {
    await open();
    await rename('no');
    await save();
    expect(screen.getByText('Username must be between 3 and 20 characters')).toBeTruthy();
    mockProfile.checkUsernameAvailable.mockResolvedValue(false);
    await rename('taken');
    await save();
    expect(screen.getByText('Username is already taken')).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('reports a name lost to someone else at the last moment', async () => {
    mockProfile.updateProfile.mockRejectedValue({ code: '23505' });
    await open();
    await rename('vega');
    await save();
    expect(screen.getByText('Username is already taken')).toBeTruthy();
  });

  it('refreshes the name that was saved when the figure fails after it', async () => {
    mockProfile.updateProfile.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error('offline'));
    await open('preset:owl');
    await rename('vega');
    await fireEvent.press(screen.getByLabelText('Knight'));
    await save();
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toBeTruthy();
  });
});
