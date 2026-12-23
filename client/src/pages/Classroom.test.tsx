// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import Classroom from './Classroom';

const send = vi.fn();
let hookState: {
  messages: { sender: string; content: string; timestamp: string; type: string }[];
  connected: boolean;
  connecting: boolean;
};

vi.mock('../hooks/useClassroom', () => ({
  useClassroom: () => ({ ...hookState, send: (t: string) => send(t) }),
}));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { email: 'me@example.com' } }) }));

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/classroom/room-7']}>
      <Routes>
        <Route path="/classroom/:roomId" element={<Classroom />} />
      </Routes>
    </MemoryRouter>,
  );

describe('Classroom page', () => {
  beforeEach(() => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
    send.mockReturnValue(true);
    hookState = { messages: [], connected: true, connecting: false };
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('shows the room id and the empty state', () => {
    renderPage();
    expect(screen.getByText('room-7')).toBeTruthy();
    expect(screen.getByText(/first one here/)).toBeTruthy();
    expect(screen.getByText('Live')).toBeTruthy();
  });

  it('reflects connecting and disconnected status', () => {
    hookState = { messages: [], connected: false, connecting: true };
    renderPage();
    expect(screen.getByText('Connecting...')).toBeTruthy();
    cleanup();

    hookState = { messages: [], connected: false, connecting: false };
    renderPage();
    expect(screen.getByText('Disconnected')).toBeTruthy();
    expect((screen.getByRole('button', { name: /Send/ }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByPlaceholderText(/Type a message/) as HTMLInputElement).disabled).toBe(true);
  });

  it('renders own, foreign and system messages differently', () => {
    hookState = {
      connected: true,
      connecting: false,
      messages: [
        { sender: 'bob@example.com', content: 'Hi there', timestamp: '10:00', type: 'CHAT' },
        { sender: 'me@example.com', content: 'Hello Bob', timestamp: '10:01', type: 'CHAT' },
        { sender: 'bob@example.com', content: 'bob left the room', timestamp: '', type: 'LEAVE' },
      ],
    };
    renderPage();
    expect(screen.queryByText(/first one here/)).toBeNull();
    // sender label and avatar are shown only for other users
    expect(screen.getByText('bob@example.com')).toBeTruthy();
    expect(screen.getByText('B')).toBeTruthy();
    expect(screen.queryByText('me@example.com')).toBeNull();
    expect(screen.getByText('bob left the room').className).toContain('chat-system-msg');
  });

  it('sends on button click and clears the input on success', () => {
    renderPage();
    const input = screen.getByPlaceholderText(/Type a message/) as HTMLInputElement;
    const button = screen.getByRole('button', { name: /Send/ }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);

    fireEvent.change(input, { target: { value: 'Hello' } });
    fireEvent.click(button);

    expect(send).toHaveBeenCalledWith('Hello');
    expect(input.value).toBe('');
  });

  it('keeps the text when sending fails', () => {
    send.mockReturnValue(false);
    renderPage();
    const input = screen.getByPlaceholderText(/Type a message/) as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'Hello' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(input.value).toBe('Hello');
  });

  it('sends on Enter but not on Shift+Enter', () => {
    renderPage();
    const input = screen.getByPlaceholderText(/Type a message/);
    fireEvent.change(input, { target: { value: 'Line' } });

    fireEvent.keyDown(input, { key: 'Enter', shiftKey: true });
    expect(send).not.toHaveBeenCalled();

    fireEvent.keyDown(input, { key: 'Enter' });
    expect(send).toHaveBeenCalledWith('Line');
  });
});
