// src/core/queue.ts
import { QueueItem, RequestOptions } from './types';
import { PRIORITY_ORDER, QUEUE_LIMIT, MAX_QUEUE_ATTEMPTS } from './constants';

export class QueueManager {
  private queue: QueueItem[] = [];
  private storage: any;

  constructor(storage: any) {
    this.storage = storage;
  }

  async add(requestOptions: RequestOptions, priority: 'critical' | 'high' | 'normal' | 'low' = 'normal'): Promise<{
    queued: boolean;
    id: string;
    position: number;
    estimatedWait: number;
  }> {
    const queueItem: QueueItem = {
      ...requestOptions,
      id: `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      timestamp: Date.now(),
      attempts: 0,
      priority,
      nextRetry: 0
    };
    
    if (this.queue.length >= QUEUE_LIMIT) {
      this.queue.sort((a, b) => PRIORITY_ORDER[b.priority] - PRIORITY_ORDER[a.priority]);
      this.queue.pop();
    }
    
    this.queue.push(queueItem);
    await this.persist();
    
    return {
      queued: true,
      id: queueItem.id,
      position: this.queue.length,
      estimatedWait: this.calculateWaitTime()
    };
  }

  async flush(batchSize: number, requestHandler: (item: QueueItem) => Promise<any>): Promise<any[]> {
    if (this.queue.length === 0) return [];
    
    this.queue.sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);
    
    const batchSizeActual = Math.min(batchSize, this.queue.length);
    const batch = this.queue.splice(0, batchSizeActual);
    const results: any[] = [];
    
    for (const item of batch) {
      try {
        const result = await requestHandler(item);
        results.push({
          id: item.id,
          status: 'success',
          data: result,
          duration: Date.now() - item.timestamp
        });
        
        item.completed = true;
      } catch (error: any) {
        results.push({
          id: item.id,
          status: 'failed',
          error: error.message,
          attempts: item.attempts + 1
        });
        
        if (item.attempts < MAX_QUEUE_ATTEMPTS) {
          item.attempts++;
          item.nextRetry = Date.now() + (1000 * Math.pow(2, item.attempts));
          this.queue.push(item);
        }
      }
    }
    
    await this.persist();
    return results;
  }

  async load(): Promise<void> {
    try {
      const savedQueue = await this.storage.get('dolphin_queue_v5');
      if (Array.isArray(savedQueue)) {
        const weekAgo = Date.now() - (7 * 24 * 60 * 60 * 1000);
        this.queue = savedQueue.filter((item: any) => 
          item.timestamp > weekAgo && item.attempts < 3
        );
      }
    } catch (error: any) {
      console.warn('[Dolphin] Failed to load queue:', error);
    }
  }

  private async persist(): Promise<void> {
    try {
      const safeQueue = this.queue.map(item => {
        const { data, ...rest } = item;
        if (data instanceof ArrayBuffer || data instanceof Blob) {
          return { ...rest, hasBinary: true, data: null };
        }
        return item;
      });
      
      await this.storage.set('dolphin_queue_v5', safeQueue);
    } catch (error: any) {
      console.warn('[Dolphin] Queue persistence failed:', error);
    }
  }

  private calculateWaitTime(): number {
    const avgRequestTime = 200;
    const queuedRequests = this.queue.filter(item => item.priority !== 'low').length;
    return queuedRequests * avgRequestTime;
  }

  getQueue(): QueueItem[] {
    return this.queue;
  }

  clear(): void {
    this.queue = [];
  }

  size(): number {
    return this.queue.length;
  }
}