// test/setup.ts
import { TextEncoder, TextDecoder } from 'util';

// Mock localStorage
const localStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn()
};

Object.defineProperty(window, 'localStorage', {
  value: localStorageMock
});

// Mock WebSocket
class MockWebSocket {
  addEventListener = jest.fn();
  send = jest.fn();
  close = jest.fn();
  readyState = 1;
  onopen = jest.fn();
  onmessage = jest.fn();
  onerror = jest.fn();
  onclose = jest.fn();
}

Object.defineProperty(window, 'WebSocket', {
  value: MockWebSocket,
  writable: true
});

// Mock fetch
global.fetch = jest.fn();

global.TextEncoder = TextEncoder as any;
global.TextDecoder = TextDecoder as any;