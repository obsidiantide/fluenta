// @vitest-environment jsdom
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { useClassroom } from './useClassroom';
import * as api from '../api/classroom';

vi.mock('../api/classroom');

type Handlers = {
  onMessage: (m: api.ChatMessage) => void;
  onConnect: () => void;
  onDisconnect: () => void;
};

let handlers: Handlers;
let client: { active: boolean; activate: ReturnType<typeof vi.fn>; deactivate: ReturnType<typeof vi.fn> };

beforeEach(() => {
  vi.resetAllMocks();
  client = { active: true, activate: vi.fn(), deactivate: vi.fn() };
  vi.mocked(api.createStompClient).mockImplementation(((_room: string, onMessage, onConnect, onDisconnect) => {
    handlers = { onMessage, onConnect: onConnect!, onDisconnect: onDisconnect! };
    return client as never;
  }) as typeof api.createStompClient);
});
afterEach(cleanup);

describe('useClassroom', () => {
  it('activates the client and starts in the connecting state', () => {
    const { result } = renderHook(() => useClassroom('r1', 'a@x.com'));
    expect(client.activate).toHaveBeenCalled();
    expect(result.current.connecting).toBe(true);
    expect(result.current.connected).toBe(false);
  });

  it('sends a JOIN message once connected', () => {
    const { result } = renderHook(() => useClassroom('r1', 'a@x.com'));
    act(() => handlers.onConnect());
    expect(result.current.connected).toBe(true);
    expect(api.sendMessage).toHaveBeenCalledWith(client, 'r1', expect.objectContaining({ type: 'JOIN', sender: 'a@x.com' }));
  });

  it('appends incoming messages and flips to disconnected on close', () => {
    const { result } = renderHook(() => useClassroom('r1', 'a@x.com'));
    act(() => handlers.onConnect());
    act(() => handlers.onMessage({ sender: 'b', content: 'hi', timestamp: '', type: 'CHAT' }));
    expect(result.current.messages).toHaveLength(1);
    act(() => handlers.onDisconnect());
    expect(result.current.connected).toBe(false);
    expect(result.current.connecting).toBe(false);
  });

  it('send trims text, publishes a CHAT message and rejects blank input', () => {
    const { result } = renderHook(() => useClassroom('r1', undefined));
    expect(result.current.send('   ')).toBe(false);
    let ok = false;
    act(() => { ok = result.current.send('  hello '); });
    expect(ok).toBe(true);
    expect(api.sendMessage).toHaveBeenCalledWith(client, 'r1', { sender: 'Anonymous', content: 'hello', timestamp: '', type: 'CHAT' });
  });

  it('sends LEAVE and deactivates on unmount', () => {
    const { unmount } = renderHook(() => useClassroom('r1', 'a@x.com'));
    unmount();
    expect(api.sendMessage).toHaveBeenCalledWith(client, 'r1', expect.objectContaining({ type: 'LEAVE' }));
    expect(client.deactivate).toHaveBeenCalled();
  });
});
