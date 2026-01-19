// src/core/cache.ts
import { CacheItem } from './types';

export class CacheManager {
  private cache = new Map<string, CacheItem>();
  private config: any;

  constructor(config: any) {
    this.config = config;
  }

  get(key: string): any {
    if (!this.config.enableCache) return null;
    
    const item = this.cache.get(key);
    if (!item) return null;
    
    const now = Date.now();
    const age = now - item.timestamp;
    
    if (age > this.config.cacheStaleTime) {
      this.cache.delete(key);
      return null;
    }
    
    // FIX: Increase access count
    item.accessCount++;
    
    return item.data;
  }

  set(key: string, data: any): void {
    if (!this.config.enableCache) return;
    
    this.cache.set(key, {
      data,
      timestamp: Date.now(),
      accessCount: 0
    });
  }

  cleanup(): void {
    const staleTime = Date.now() - this.config.cacheStaleTime;
    
    for (const [key, item] of this.cache.entries()) {
      if (item.timestamp < staleTime) {
        this.cache.delete(key);
      }
    }
  }

  clear(pattern?: string): void {
    if (!pattern) {
      this.cache.clear();
    } else {
      for (const key of this.cache.keys()) {
        if (key.includes(pattern)) {
          this.cache.delete(key);
        }
      }
    }
  }

  size(): number {
    return this.cache.size;
  }
  
  // Optional: Get cache stats
  getStats() {
    return {
      size: this.cache.size,
      items: Array.from(this.cache.entries()).map(([key, item]) => ({
        key,
        age: Date.now() - item.timestamp,
        accessCount: item.accessCount
      }))
    };
  }
}