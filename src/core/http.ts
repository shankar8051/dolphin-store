// src/core/http.ts
import { RequestOptions } from './types';

export class HttpHandler {
  private config: any;
  private state: any;

  constructor(config: any, state: any) {
    this.config = config;
    this.state = state;
  }

  async execute(options: RequestOptions): Promise<any> {
    const { path, method = 'GET', data, headers = {}, authReq = true } = options;
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);
    
    try {
      const fullUrl = path.startsWith('http') ? path : `${this.config.baseURL}${path}`;
      
      const requestHeaders: {[key: string]: string} = { ...headers };
      
      if (data instanceof FormData) {
        delete requestHeaders['Content-Type'];
      } else if (data instanceof ArrayBuffer || data instanceof Uint8Array) {
        requestHeaders['Content-Type'] = 'application/octet-stream';
      } else if (typeof data === 'object' && data !== null) {
        requestHeaders['Content-Type'] = 'application/json';
      }
      
      if (authReq && this.state.token) {
        requestHeaders.Authorization = `Bearer ${this.state.token}`;
      }
      
      requestHeaders['X-Platform'] = this.config.platform;
      requestHeaders['X-Device-ID'] = this.config.deviceId;
      
      let body: any;
      if (data instanceof FormData || data instanceof ArrayBuffer || data instanceof Uint8Array) {
        body = data;
      } else if (typeof data === 'object' && data !== null) {
        body = JSON.stringify(data);
      } else if (data !== undefined) {
        body = String(data);
      }
      
      const response = await fetch(fullUrl, {
        method,
        headers: requestHeaders,
        body: method !== 'GET' && method !== 'HEAD' ? body : undefined,
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      
      if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        throw new Error(errorText || `HTTP ${response.status}`);
      }
      
      return this.parseResponse(response);
      
    } catch (error: any) {
      clearTimeout(timeoutId);
      throw error;
    }
  }

  private async parseResponse(response: Response): Promise<any> {
    const contentType = response.headers.get('content-type');
    
    if (contentType?.includes('application/json')) {
      return await response.json();
    } else if (contentType?.includes('text/')) {
      return await response.text();
    } else {
      return await response.arrayBuffer();
    }
  }

  async cachedRequest(
    options: RequestOptions, 
    cacheGet: (key: string) => any,
    cacheSet: (key: string, data: any) => void,
    deduplicatedHandler: (options: RequestOptions) => Promise<any>
  ): Promise<any> {
    const cacheKey = this.generateCacheKey(options);
    const cached = cacheGet(cacheKey);
    const now = Date.now();
    
    if (cached && (now - (cached as any).timestamp) < this.config.cacheFreshTime) {
      (cached as any).accessCount++;
      return Promise.resolve(cached);
    }
    
    if (cached && (now - (cached as any).timestamp) < this.config.cacheStaleTime) {
      (cached as any).accessCount++;
      
      setTimeout(async () => {
        try {
          const freshData = await deduplicatedHandler(options);
          cacheSet(cacheKey, freshData);
        } catch (error: any) {
          console.warn('[Dolphin] Background cache refresh failed:', error);
        }
      }, 0);
      
      return Promise.resolve(cached);
    }
    
    const freshData = await deduplicatedHandler(options);
    cacheSet(cacheKey, freshData);
    return freshData;
  }

  private generateCacheKey(options: RequestOptions): string {
    const { path, method = 'GET', data } = options;
    const dataStr = data ? JSON.stringify(data) : '';
    return `${method}:${path}:${dataStr}`;
  }
}