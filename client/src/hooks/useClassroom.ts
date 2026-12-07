import { useCallback, useEffect, useRef, useState } from 'react';
import type { Client } from '@stomp/stompjs';
import { createStompClient, sendMessage } from '../api/classroom';
import type { ChatMessage } from '../api/classroom';

export function useClassroom(roomId: string | undefined, email: string | undefined) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(true);
  const clientRef = useRef<Client | null>(null);
  const sender = email || 'Anonymous';

  useEffect(() => {
    if (!roomId) return;

    const client = createStompClient(
      roomId,
      (msg) => setMessages((prev) => [...prev, msg]),
      () => {
        setConnected(true);
        setConnecting(false);
        sendMessage(client, roomId, {
          sender,
          content: `${email} joined the room`,
          timestamp: '',
          type: 'JOIN',
        });
      },
      () => {
        setConnected(false);
        setConnecting(false);
      },
    );

    client.activate();
    clientRef.current = client;

    return () => {
      if (client.active) {
        sendMessage(client, roomId, {
          sender,
          content: `${email} left the room`,
          timestamp: '',
          type: 'LEAVE',
        });
        client.deactivate();
      }
      clientRef.current = null;
    };
  }, [roomId, email, sender]);

  const send = useCallback(
    (text: string): boolean => {
      const content = text.trim();
      const client = clientRef.current;
      if (!content || !client?.active || !roomId) return false;
      sendMessage(client, roomId, { sender, content, timestamp: '', type: 'CHAT' });
      return true;
    },
    [roomId, sender],
  );

  return { messages, connected, connecting, send };
}
