// src/core/types.ts
export interface DolphinConfig {
  baseURL?: string;
  timeout?: number;
  retryAttempts?: number;
  retryBaseDelay?: number;
  enableOffline?: boolean;
  enableCache?: boolean;
  cacheFreshTime?: number;
  cacheStaleTime?: number;
  batchSize?: number;
  wsEndpoint?: string;
  wsReconnectDelay?: number;
  deviceId?: string;
}

export interface RequestOptions {
  path: string;
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH' | 'HEAD';
  data?: any;
  headers?: Record<string, string>;
  authReq?: boolean;
  cache?: boolean;
  deduplicate?: boolean;
  priority?: 'critical' | 'high' | 'normal' | 'low';
}

export interface QueueItem extends RequestOptions {
  id: string;
  timestamp: number;
  attempts: number;
  priority: 'critical' | 'high' | 'normal' | 'low';
  nextRetry?: number;
  completed?: boolean;
}

export interface CacheItem {
  data: any;
  timestamp: number;
  accessCount: number;
}

export interface Metrics {
  requestCount: number;
  successCount: number;
  cacheHits: number;
  queueSizeHistory: number[];
  lastFlushTime: number;
  averageRequestTime: number;
}

export interface StorageMethods {
  get: (key: string) => Promise<any>;
  set: (key: string, val: any) => Promise<void>;
  remove: (key: string) => Promise<void>;
}

export type PlatformType = 'web' | 'mobile' | 'iot';