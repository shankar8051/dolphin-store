// src/core/request.ts
import { RequestOptions } from './types';

export class RequestManager {
  private config: any;
  private state: any;
  private pendingRequests = new Map<string, Promise<any>>();

  constructor(config: any, state: any) {
    this.config = config;
    this.state = state;
  }

  generateKey(options: RequestOptions): string {
    const { path, method = 'GET', data } = options;
    const dataStr = data ? JSON.stringify(data) : '';
    return `${method}:${path}:${dataStr}`;
  }

  async deduplicatedRequest(options: RequestOptions, handler: (options: RequestOptions) => Promise<any>): Promise<any> {
    const key = this.generateKey(options);
    
    if (this.pendingRequests.has(key)) {
      console.log('[Dolphin] Returning deduplicated request');
      return this.pendingRequests.get(key);
    }
    
    const requestPromise = this.executeWithRetry(options, handler)
      .finally(() => {
        this.pendingRequests.delete(key);
      });
    
    this.pendingRequests.set(key, requestPromise);
    return requestPromise;
  }

  private async executeWithRetry(options: RequestOptions, handler: (options: RequestOptions) => Promise<any>, attempt: number = 1): Promise<any> {
    try {
      return await handler(options);
    } catch (error: any) {
      if (this.shouldNotRetry(error) || attempt > this.config.retryAttempts) {
        throw error;
      }
      
      const delay = Math.min(
        this.config.retryBaseDelay * Math.pow(2, attempt - 1),
        10000
      );
      const jitter = Math.random() * 200;
      
      await new Promise(resolve => setTimeout(resolve, delay + jitter));
      
      console.log(`[Dolphin] Retrying request (attempt ${attempt + 1}/${this.config.retryAttempts})`);
      return this.executeWithRetry(options, handler, attempt + 1);
    }
  }

  private shouldNotRetry(error: Error): boolean {
    if (error.message?.includes('HTTP 4')) {
      const statusMatch = error.message.match(/HTTP (\d+)/);
      if (statusMatch) {
        const status = parseInt(statusMatch[1]);
        return ![408, 429].includes(status);
      }
    }
    
    return error.name === 'AbortError' || 
           error.message?.includes('Network Error') ||
           error.message?.includes('Failed to fetch');
  }

  cancelRequest(key: string): void {
    if (this.pendingRequests.has(key)) {
      console.log(`[Dolphin] Cancelling request: ${key}`);
      this.pendingRequests.delete(key);
    }
  }

  clearPending(): void {
    this.pendingRequests.clear();
  }
}