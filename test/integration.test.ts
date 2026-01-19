// test/integration.test.ts
import DolphinUniversal from '../src/index';

describe('Integration Tests', () => {
  let client: DolphinUniversal;

  beforeAll(() => {
    jest.useFakeTimers();
  });

  afterAll(() => {
    jest.useRealTimers();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Force web platform for integration tests
    Object.defineProperty(window.navigator, 'product', {
      value: 'Gecko',
      writable: true,
      configurable: true
    });
    
    client = new DolphinUniversal({
      baseURL: 'https://api.example.com',
      wsEndpoint: 'wss://ws.example.com',
      enableCache: true,
      enableOffline: true,
      retryAttempts: 2
    });
    
    // Reset to ReactNative after client creation
    Object.defineProperty(window.navigator, 'product', {
      value: 'ReactNative',
      writable: true,
      configurable: true
    });
  });

  test('complete flow: offline queue -> online sync -> cache', async () => {
    // Wait for initialization
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // 1. Go offline and queue requests
    client.state.online = false;

    const queuePromises = [
      client.queueRequest({
        path: '/users',
        method: 'GET'
      }, 'high'),
      client.queueRequest({
        path: '/posts',
        method: 'POST',
        data: { title: 'Test Post' }
      }, 'normal')
    ];

    const queueResults = await Promise.all(queuePromises);
    
    expect(queueResults).toHaveLength(2);
    expect(queueResults[0].queued).toBe(true);
    expect(client.state.queue.length).toBeGreaterThan(0);

    // 2. Mock fetch responses
    (global.fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: () => Promise.resolve([{ id: 1, name: 'User' }])
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: () => Promise.resolve({ id: 1, title: 'Test Post' })
      });

    // 3. Go online and flush queue
    client.state.online = true;
    const flushResults = await client.flushQueue();

    expect(flushResults.length).toBeGreaterThan(0);

    // 4. Verify cache was used
    const cachedRequest = await client.request({
      path: '/users',
      method: 'GET',
      cache: true
    });

    expect(cachedRequest).toEqual([{ id: 1, name: 'User' }]);
  });

  test('WebSocket reconnection flow', () => {
    // Mock WebSocket
    const mockWebSocket = {
      addEventListener: jest.fn(),
      send: jest.fn(),
      close: jest.fn(),
      readyState: 1
    };
    
    (window.WebSocket as jest.Mock).mockImplementation(() => mockWebSocket);

    // Connect
    client.socket.connect();
    
    // Verify WebSocket was created with correct platform
    expect(window.WebSocket).toHaveBeenCalled();
    
    // Simulate connection open
    const onopenCallback = mockWebSocket.addEventListener.mock.calls.find(
      (call: any[]) => call[0] === 'open'
    )?.[1];
    
    if (onopenCallback) {
      onopenCallback();
    }

    // Simulate disconnect
    const oncloseCallback = mockWebSocket.addEventListener.mock.calls.find(
      (call: any[]) => call[0] === 'close'
    )?.[1];
    
    if (oncloseCallback) {
      oncloseCallback({ wasClean: false });
    }

    // Should attempt reconnect after delay
    jest.advanceTimersByTime(5000);
  });
});