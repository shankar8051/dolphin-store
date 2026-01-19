// src/core/metrics.ts
export class MetricsCollector {
  private metrics: any = {
    requestCount: 0,
    successCount: 0,
    cacheHits: 0,
    queueSizeHistory: [],
    lastFlushTime: 0,
    averageRequestTime: 0
  };

  trackRequest(): void {
    this.metrics.requestCount++;
  }

  trackSuccess(duration: number): void {
    this.metrics.successCount++;
    this.metrics.averageRequestTime = 
      (this.metrics.averageRequestTime * (this.metrics.successCount - 1) + duration) / this.metrics.successCount;
  }

  trackCacheHit(): void {
    this.metrics.cacheHits++;
  }

  trackQueueSize(size: number): void {
    this.metrics.queueSizeHistory.push(size);
    if (this.metrics.queueSizeHistory.length > 100) {
      this.metrics.queueSizeHistory.shift();
    }
  }

  trackFlush(): void {
    this.metrics.lastFlushTime = Date.now();
  }

  getMetrics(): any {
    return { ...this.metrics };
  }

  reset(): void {
    this.metrics = {
      requestCount: 0,
      successCount: 0,
      cacheHits: 0,
      queueSizeHistory: [],
      lastFlushTime: 0,
      averageRequestTime: 0
    };
  }
}