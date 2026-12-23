// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Profile from './Profile';

const logout = vi.fn();
const navigate = vi.fn();
let user: { email: string; role: string; token: string } | null;

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user, logout }) }));
vi.mock('react-router-dom', async (orig) => ({
  ...(await orig<typeof import('react-router-dom')>()),
  useNavigate: () => navigate,
}));

const renderPage = () => render(<MemoryRouter><Profile /></MemoryRouter>);

describe('Profile page', () => {
  beforeEach(() => {
    user = { email: 'ann@example.com', role: 'TEACHER', token: 'abc.def.ghijklmnop' };
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('shows the email, role badge and avatar initial', () => {
    renderPage();
    expect(screen.getByRole('heading', { name: 'ann@example.com' })).toBeTruthy();
    expect(screen.getByText('A').className).toContain('profile-avatar');
    const badges = screen.getAllByText('TEACHER');
    expect(badges.some((el) => el.className.includes('role-teacher'))).toBe(true);
  });

  it('masks the token and shows only its last 8 characters', () => {
    renderPage();
    expect(screen.getByText('JWT ••••ghijklmnop'.replace('ghijklmnop', 'ijklmnop'))).toBeTruthy();
    expect(screen.queryByText(/abc\.def/)).toBeNull();
  });

  it('does not show a fabricated membership date', () => {
    renderPage();
    expect(screen.queryByText(/Member Since/)).toBeNull();
  });

  it('logs out and navigates home', () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: /Logout/ }));
    expect(logout).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith('/');
  });
});
