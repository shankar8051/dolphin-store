// test/basic.test.ts
import DolphinUniversal from '../src/index';

// Mock fetch
global.fetch = jest.fn();

describe('DolphinUniversal Client - Basic Functionality', () => {
  let client: DolphinUniversal;

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Mock navigator for platform detection
    Object.defineProperty(window, 'navigator', {
      writable: true,
      value: {
        onLine: true,
        product: 'ReactNative'
      }
    });

    client = new DolphinUniversal({
      baseURL: 'https://api.example.com',
      timeout: 5000,
      enableCache: true
    });
  });

  test('should create client instance', () => {
    expect(client).toBeInstanceOf(DolphinUniversal);
    expect(client.config.baseURL).toBe('https://api.example.com');
    expect(client.config.timeout).toBe(5000);
    expect(client.config.enableCache).toBe(true);
  });

  test('should detect platform correctly', () => {
    // Should detect mobile since navigator.product is ReactNative
    expect(client.platform).toBe('mobile');
  });

  test('should have authentication methods', () => {
    expect(typeof client.auth.set).toBe('function');
    expect(typeof client.auth.clear).toBe('function');
    expect(typeof client.auth.refresh).toBe('function');
  });

  test('should have request methods', () => {
    expect(typeof client.request).toBe('function');
    expect(typeof client.queueRequest).toBe('function');
    expect(typeof client.flushQueue).toBe('function');
  });

  test('should have WebSocket methods', () => {
    expect(typeof client.socket.connect).toBe('function');
    expect(typeof client.socket.subscribe).toBe('function');
    expect(typeof client.socket.send).toBe('function');
  });

  test('should have platform-specific APIs', () => {
    expect(typeof client.web.uploadFile).toBe('function');
    expect(typeof client.mobile.sendImage).toBe('function');
    expect(typeof client.iot.sendSensorBatch).toBe('function');
  });

  test('should have utility methods', () => {
    expect(typeof client.getMetrics).toBe('function');
    expect(typeof client.clearCache).toBe('function');
    expect(typeof client.cancelRequest).toBe('function');
  });

  test('should initialize with device ID', () => {
    expect(client.config.deviceId).toMatch(/^dev_\d+_[a-z0-9]+$/);
  });

  test('should have initial state', () => {
    expect(client.state.token).toBeNull();
    expect(client.state.user).toBeNull();
    expect(client.state.online).toBe(true);
    expect(client.state.wsConnected).toBe(false);
    expect(Array.isArray(client.state.queue)).toBe(true);
  });
});

describe('Platform Detection', () => {
  test('should detect web platform', () => {
    Object.defineProperty(window, 'navigator', {
      writable: true,
      value: { product: 'Gecko' }
    });

    // Provide baseURL to pass validation
    const webClient = new DolphinUniversal({
      baseURL: 'https://test.com'
    });
    expect(webClient.platform).toBe('web');
    
    // Reset to ReactNative
    Object.defineProperty(window, 'navigator', {
      writable: true,
      value: { product: 'ReactNative' }
    });
  });

  test('should detect IoT platform when no window', () => {
    // Temporarily remove window
    const originalWindow = (global as any).window;
    delete (global as any).window;

    // Provide baseURL to pass validation
    const iotClient = new DolphinUniversal({
      baseURL: 'https://iot.example.com'
    });
    expect(iotClient.platform).toBe('iot');

    // Restore window
    (global as any).window = originalWindow;
  });
});