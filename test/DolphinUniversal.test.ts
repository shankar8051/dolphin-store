// test/DolphinUniversal.test.ts
import DolphinUniversal from '../src/index';

// Mock fetch
global.fetch = jest.fn();
const mockFetch = fetch as jest.MockedFunction<typeof fetch>;

// Mock WebSocket
const mockWebSocketInstance = {
  send: jest.fn(),
  close: jest.fn(),
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
  readyState: 1, // WebSocket.OPEN
  CONNECTING: 0,
  OPEN: 1,
  CLOSING: 2,
  CLOSED: 3
};

// Mock WebSocket constructor
const mockWebSocket = jest.fn(() => mockWebSocketInstance);

describe('DolphinUniversal Client', () => {
  let client: DolphinUniversal;

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Mock WebSocket globally
    (global as any).WebSocket = mockWebSocket;
    
    // Force mobile platform for tests
    Object.defineProperty(window.navigator, 'product', {
      value: 'ReactNative',
      writable: true,
      configurable: true
    });
    
    // Mock localStorage
    const localStorageMock = {
      getItem: jest.fn(),
      setItem: jest.fn(),
      removeItem: jest.fn(),
      clear: jest.fn()
    };
    Object.defineProperty(window, 'localStorage', {
      value: localStorageMock,
      writable: true
    });
    
    client = new DolphinUniversal({
      baseURL: 'https://api.example.com',
      timeout: 1000,
      retryAttempts: 2,
      enableCache: true
    });
    
    mockFetch.mockClear();
    mockWebSocket.mockClear();
    mockWebSocketInstance.send.mockClear();
    mockWebSocketInstance.addEventListener.mockClear();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('Configuration', () => {
    test('should initialize with default config', () => {
      expect(client.config.baseURL).toBe('https://api.example.com');
      expect(client.config.timeout).toBe(1000);
      expect(client.config.enableCache).toBe(true);
    });

    test('should throw error for invalid config', () => {
      expect(() => new DolphinUniversal({ timeout: 50 }))
        .toThrow('timeout must be a number >= 100ms');
    });

    test('should generate unique device ID', () => {
      expect(client.config.deviceId).toMatch(/^dev_\d+_[a-z0-9]+$/);
    });
  });

  describe('Platform Detection', () => {
    test('should detect mobile platform', () => {
      expect(client.platform).toBe('mobile');
    });

    test('should detect web platform', () => {
      // Temporarily change to web
      Object.defineProperty(window.navigator, 'product', {
        value: 'Gecko',
        writable: true,
        configurable: true
      });
      
      const webClient = new DolphinUniversal({ baseURL: 'https://test.com' });
      expect(webClient.platform).toBe('web');
      
      // Reset
      Object.defineProperty(window.navigator, 'product', {
        value: 'ReactNative',
        writable: true,
        configurable: true
      });
    });
  });

  describe('Authentication', () => {
    test('should set and clear auth token', async () => {
      const token = 'test-token-123';
      const user = { id: 1, name: 'Test User' };

      await client.auth.set(token, user);
      
      expect(client.state.token).toBe(token);
      expect(client.state.user).toEqual(user);

      await client.auth.clear();
      expect(client.state.token).toBeNull();
      expect(client.state.user).toBeNull();
    });

    test('should handle token refresh', async () => {
      const oldToken = 'old-token';
      const newToken = 'new-token';
      
      await client.auth.set(oldToken);
      
      // Mock the request method
      const mockRequest = jest.spyOn(client, 'request').mockResolvedValue({
        token: newToken,
        user: null
      } as any);

      const refreshedToken = await client.auth.refresh(
        (options: any) => client.request(options)
      );
      
      expect(refreshedToken).toBe(newToken);
      expect(client.state.token).toBe(newToken);
      
      mockRequest.mockRestore();
    });
  });

  describe('HTTP Requests', () => {
    test('should make successful GET request', async () => {
      const mockResponse = { data: 'test' };
      
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: () => Promise.resolve(mockResponse)
      } as any);

      const result = await client.request({
        path: '/test',
        method: 'GET'
      });

      expect(result).toEqual(mockResponse);
      
      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.example.com/test',
        expect.objectContaining({
          method: 'GET',
          headers: expect.objectContaining({
            'X-Device-ID': expect.any(String),
            'X-Platform': 'mobile'
          })
        })
      );
    });

    test('should retry failed requests', async () => {
      // Set longer timeout for this test
      jest.setTimeout(15000);
      
      mockFetch
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          headers: new Headers({ 'content-type': 'application/json' }),
          json: () => Promise.resolve({ data: 'test' })
        } as any);

      const result = await client.request({
        path: '/test',
        method: 'GET'
      });

      expect(result).toEqual({ data: 'test' });
      expect(mockFetch).toHaveBeenCalledTimes(2);
    }, 15000);

    test('should handle request deduplication', async () => {
      const mockResponse = { data: 'test' };
      
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: () => Promise.resolve(mockResponse)
      } as any);

      const promise1 = client.request({ path: '/test', method: 'GET' });
      const promise2 = client.request({ path: '/test', method: 'GET' });

      const [result1, result2] = await Promise.all([promise1, promise2]);

      expect(result1).toEqual(mockResponse);
      expect(result2).toEqual(mockResponse);
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });
  });

  describe('Caching', () => {
    test('should cache GET requests', async () => {
      jest.setTimeout(10000);
      
      const mockResponse = { data: 'cached' };
      
      // Set up mock to only work once
      mockFetch.mockImplementationOnce(() => {
        return Promise.resolve({
          ok: true,
          status: 200,
          headers: new Headers({ 'content-type': 'application/json' }),
          json: () => Promise.resolve(mockResponse)
        } as any);
      });

      // First request
      const result1 = await client.request({
        path: '/cache-test',
        method: 'GET',
        cache: true
      });

      // Second request - if cache works, should succeed without calling fetch again
      const result2 = await client.request({
        path: '/cache-test',
        method: 'GET',
        cache: true
      });

      expect(result1).toEqual(mockResponse);
      expect(result2).toEqual(mockResponse);
      
      // Fetch should only be called once
      expect(mockFetch).toHaveBeenCalledTimes(1);
    }, 10000);
  });

  describe('Queue System', () => {
    test('should queue requests when offline', async () => {
      // Mock offline state
      (client as any).state.online = false;

      const queueResult = await client.queueRequest({
        path: '/queue-test',
        method: 'POST',
        data: { test: 'data' }
      }, 'high');

      expect(queueResult.queued).toBe(true);
      expect(queueResult.id).toMatch(/^req_\d+_[a-z0-9]+$/);
      expect(client.state.queue.length).toBeGreaterThan(0);
    });

    test('should flush queue when online', async () => {
      // Add to queue
      await client.queueRequest({
        path: '/flush-test',
        method: 'POST',
        data: { test: 'flush' }
      });

      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: () => Promise.resolve({ success: true })
      } as any);

      const results = await client.flushQueue();
      
      expect(results.length).toBeGreaterThan(0);
      expect(results[0].status).toBe('success');
    });
  });

  describe('WebSocket', () => {
    test('should connect to WebSocket', () => {
      const wsClient = new DolphinUniversal({
        wsEndpoint: 'wss://ws.example.com'
      });

      wsClient.socket.connect();
      
      expect(mockWebSocket).toHaveBeenCalledWith(
        'wss://ws.example.com?platform=mobile'
      );
    });

    test('should handle subscriptions', () => {
      const callback = jest.fn();
      const unsubscribe = client.socket.subscribe('updates', callback);

      expect(client.state.wsSubscriptions.has('updates')).toBe(true);
      
      const subscriptions = client.state.wsSubscriptions.get('updates');
      if (subscriptions) {
        expect(subscriptions).toContain(callback);
      }

      unsubscribe();
      
      const updatedSubscriptions = client.state.wsSubscriptions.get('updates');
      if (updatedSubscriptions) {
        expect(updatedSubscriptions).not.toContain(callback);
      }
    });
  });

  describe('Platform-specific APIs', () => {
    test('web platform should have uploadFile', () => {
      // Temporarily mock as web
      Object.defineProperty(window.navigator, 'product', {
        value: 'Gecko',
        writable: true,
        configurable: true
      });
      
      const webClient = new DolphinUniversal({ baseURL: 'https://test.com' });
      expect(typeof (webClient as any).web?.uploadFile).toBe('function');
      
      // Reset
      Object.defineProperty(window.navigator, 'product', {
        value: 'ReactNative',
        writable: true,
        configurable: true
      });
    });

    test('mobile platform should have sendImage', () => {
      expect(typeof (client as any).mobile?.sendImage).toBe('function');
    });
  });

  describe('Metrics', () => {
    test('should track request metrics', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: () => Promise.resolve({ data: 'test' })
      } as any);

      await client.request({ path: '/metrics-test', method: 'GET' });
      
      const metrics = client.getMetrics();
      
      console.log('Metrics after request:', metrics);
      
      expect(metrics).toBeDefined();
      expect(typeof metrics.requestCount).toBe('number');
    });
  });
});