// src/core/DolphinUniversal.ts
import { DolphinConfig, RequestOptions, PlatformType } from './types';
import { ConfigManager } from './config';
import { StorageManager } from './storage';
import { PlatformDetector } from './platform';
import { CacheManager } from './cache';
import { QueueManager } from './queue';
import { RequestManager } from './request';
import { HttpHandler } from './http';
import { AuthManager } from './auth';
import { WebSocketManager } from './websocket';
import { MetricsCollector } from './metrics';
import { NetworkManager } from './network';
import { WebPlatform } from '../platform/web';
import { MobilePlatform } from '../platform/mobile';
import { IoTPlatform } from '../platform/iot';

export class DolphinUniversal {
  public platform: PlatformType;
  public config: DolphinConfig & { platform?: PlatformType };
  public state: any;
  public metrics: any;
  public auth: any;
  public socket: any;
  public web: any;
  public mobile: any;
  public iot: any;

  private cacheManager!: CacheManager;
  private queueManager!: QueueManager;
  private requestManager!: RequestManager;
  private httpHandler!: HttpHandler;
  private metricsCollector!: MetricsCollector;
  private networkManager!: NetworkManager;
  private storage: any;

  constructor(userConfig: DolphinConfig = {}) {
    this.platform = PlatformDetector.detect();
    this.config = ConfigManager.createConfig(userConfig) as DolphinConfig & { platform?: PlatformType };
    
    // Add platform to config for other managers to use
    this.config.platform = this.platform;
    
    this.storage = StorageManager.createStorage(this.platform);

    this.initState();
    this.initManagers();
    this.initPlatformMethods();
    this.setupIntervals();
  }

  private initState(): void {
    this.state = {
      token: null,
      user: null,
      queue: [],
      online: true,
      ws: null,
      wsConnected: false,
      wsSubscriptions: new Map(),
      wsMessageQueue: []
    };
  }

  private initManagers(): void {
    this.cacheManager = new CacheManager(this.config);
    this.queueManager = new QueueManager(this.storage);
    this.requestManager = new RequestManager(this.config, this.state);
    this.httpHandler = new HttpHandler(this.config, this.state);
    this.metricsCollector = new MetricsCollector();
    this.networkManager = new NetworkManager(this.state);

    // Create socket first
    this.socket = new WebSocketManager(this.config, this.state, null);
    
    // Create auth with request handler
    this.auth = new AuthManager(this.state, this.storage, this.socket);
    
    // Set request handler for auth refresh
    (this.auth as any).requestHandler = (options: any) => this.request(options);
    
    // Update socket with auth reference
    (this.socket as any).auth = this.auth;
  }

  private initPlatformMethods(): void {
    this.web = new WebPlatform(this.config, this.state);
    this.mobile = new MobilePlatform(this.storage);
    this.iot = new IoTPlatform(this.config, this.state, this.socket);
  }

  private async setupIntervals(): Promise<void> {
    // Load persisted state
    await this.loadPersistedState();
    
    // Auto-flush queue every 30 seconds
    setInterval(() => this.flushQueue(), 30000);
    
    // Auto-clean old cache every 5 minutes
    setInterval(() => this.cacheManager.cleanup(), 300000);
  }

  private async loadPersistedState(): Promise<void> {
    try {
      await this.queueManager.load();
      
      const token = await this.storage.get('dolphin_token');
      if (token) {
        this.state.token = token;
        this.state.user = await this.storage.get('dolphin_user');
      }
    } catch (error: any) {
      console.warn('Failed to load persisted state:', error);
    }
  }

  // ==================== PUBLIC API ====================

  async request(options: RequestOptions): Promise<any> {
    const { cache = false, deduplicate = true, ...requestOptions } = options;
    
    // Track request in metrics
    this.metricsCollector.trackRequest();
    
    if (cache && requestOptions.method === 'GET') {
      return this.httpHandler.cachedRequest(
        requestOptions,
        (key) => this.cacheManager.get(key),
        (key, data) => this.cacheManager.set(key, data),
        (opt) => this.requestManager.deduplicatedRequest(opt, (opt) => this.httpHandler.execute(opt))
      );
    }
    
    if (deduplicate) {
      return this.requestManager.deduplicatedRequest(
        requestOptions, 
        (opt) => this.httpHandler.execute(opt)
      );
    }
    
    return this.httpHandler.execute(requestOptions);
  }

  async queueRequest(requestOptions: RequestOptions, priority: 'critical' | 'high' | 'normal' | 'low' = 'normal'): Promise<any> {
    const result = await this.queueManager.add(requestOptions, priority);
    
    // Update state queue
    this.state.queue = this.queueManager.getQueue();
    
    return result;
  }

  async flushQueue(): Promise<any[]> {
    if (!this.state.online || this.queueManager.size() === 0) return [];
    
    const results = await this.queueManager.flush(
      this.config.batchSize || 20, 
      (item) => this.request(item)
    );
    
    // Update state queue
    this.state.queue = this.queueManager.getQueue();
    this.metricsCollector.trackFlush();
    
    return results;
  }

  getMetrics(): any {
    const baseMetrics = this.metricsCollector.getMetrics();
    return {
      ...baseMetrics,
      queueSize: this.queueManager.size(),
      cacheSize: this.cacheManager.size(),
      wsConnected: this.state.wsConnected,
      wsQueueSize: this.state.wsMessageQueue.length,
      subscriptions: this.state.wsSubscriptions.size
    };
  }

  clearCache(pattern?: string): void {
    this.cacheManager.clear(pattern);
  }

  cancelRequest(requestKey: string): void {
    this.requestManager.cancelRequest(requestKey);
  }

  // WebSocket proxy methods
  flushWebSocketQueue(): void {
    this.socket.flushMessageQueue();
  }
}

export default DolphinUniversal;