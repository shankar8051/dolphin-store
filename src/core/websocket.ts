// src/core/websocket.ts
export class WebSocketManager {
  private config: any;
  private state: any;
  private auth: any;

  constructor(config: any, state: any, auth: any) {
    this.config = config;
    this.state = state;
    this.auth = auth;
  }

  connect(url: string = this.config.wsEndpoint): void {
    if (!url) {
      console.warn('[Dolphin] No WebSocket endpoint configured');
      return;
    }
    
    // Get platform from config
    const platform = this.config.platform || 'web';
    const wsUrl = this.state.token 
      ? `${url}?token=${encodeURIComponent(this.state.token)}&platform=${platform}`
      : `${url}?platform=${platform}`;
    
    this.state.ws = new WebSocket(wsUrl);
    
    this.state.ws.onopen = () => {
      this.state.wsConnected = true;
      console.log('[Dolphin] WebSocket connected');
      this.resubscribeAll();
      this.flushMessageQueue();
    };
    
    this.state.ws.onmessage = (event: MessageEvent) => {
      if (typeof event.data === 'string') {
        this.handleTextMessage(event.data);
      } else if (event.data instanceof ArrayBuffer) {
        this.handleBinaryMessage(event.data);
      }
    };
    
    this.state.ws.onclose = (event: CloseEvent) => {
      this.state.wsConnected = false;
      console.log(`[Dolphin] WebSocket disconnected (code: ${event.code})`);
      
      if (!event.wasClean) {
        setTimeout(() => {
          if (!this.state.wsConnected) {
            this.connect(url);
          }
        }, this.config.wsReconnectDelay || 5000);
      }
    };
    
    this.state.ws.onerror = (error: Event) => {
      console.error('[Dolphin] WebSocket error:', error);
    };
  }

  disconnect(): void {
    if (this.state.ws) {
      this.state.ws.close(1000, 'Client disconnected');
      this.state.ws = null;
      this.state.wsConnected = false;
    }
  }

  send(data: any): void {
    if (!this.state.wsConnected) {
      this.queueMessage(data, 'json');
      if (!this.state.ws && this.config.wsEndpoint) {
        this.connect();
      }
      throw new Error('WebSocket not connected. Message queued.');
    }
    
    const message = typeof data === 'object' ? JSON.stringify(data) : data;
    this.state.ws.send(message);
  }

  sendBinary(buffer: ArrayBuffer): void {
    if (!this.state.wsConnected) {
      this.queueMessage(buffer, 'binary');
      throw new Error('WebSocket not connected. Binary message queued.');
    }
    
    if (buffer instanceof ArrayBuffer) {
      this.state.ws.send(buffer);
    } else {
      throw new Error('Data must be ArrayBuffer for binary WebSocket');
    }
  }

  subscribe(topic: string, callback: (data: any) => void): () => void {
    if (!this.state.wsSubscriptions.has(topic)) {
      this.state.wsSubscriptions.set(topic, []);
    }
    
    this.state.wsSubscriptions.get(topic)!.push(callback);
    
    if (this.state.wsConnected) {
      this.sendSubscription(topic);
    }
    
    return () => this.unsubscribe(topic, callback);
  }

  unsubscribe(topic: string, callback: (data: any) => void): void {
    if (!this.state.wsSubscriptions.has(topic)) return;
    
    const callbacks = this.state.wsSubscriptions.get(topic)!;
    const index = callbacks.indexOf(callback);
    
    if (index > -1) {
      callbacks.splice(index, 1);
      
      if (callbacks.length === 0) {
        this.state.wsSubscriptions.delete(topic);
        if (this.state.wsConnected) {
          this.sendUnsubscription(topic);
        }
      }
    }
  }

  resubscribeAll(): void {
    if (!this.state.wsConnected) return;
    
    for (const [topic, callbacks] of this.state.wsSubscriptions.entries()) {
      if (callbacks.length > 0) {
        this.sendSubscription(topic);
      }
    }
  }

  private handleTextMessage(data: string): void {
    try {
      const message = JSON.parse(data);
      this.processMessage(message);
    } catch (error) {
      console.warn('[Dolphin] Failed to parse WebSocket message:', error);
    }
  }

  private handleBinaryMessage(buffer: ArrayBuffer): void {
    if (this.config.platform === 'iot') {
      const view = new DataView(buffer);
      const sensorType = view.getUint8(0);
      const value = view.getFloat32(1, true);
      
      this.emitSensorData(sensorType, value);
    }
  }

  private processMessage(message: any): void {
    switch (message.type) {
      case 'data_update':
        this.handleDataUpdate(message);
        break;
      case 'auth_required':
        this.handleAuthRequired();
        break;
      case 'sync_request':
        this.handleSyncRequest();
        break;
      case 'ping':
        this.handlePing();
        break;
    }
  }

  private handleDataUpdate(message: any): void {
    if (message.topic && this.state.wsSubscriptions.has(message.topic)) {
      const callbacks = this.state.wsSubscriptions.get(message.topic)!;
      callbacks.forEach((callback: (data: any) => void) => callback(message.payload));
    }
  }

  private handleAuthRequired(): void {
    if (this.state.token) {
      this.send({ type: 'auth', token: this.state.token });
    }
  }

  private handleSyncRequest(): void {
    // This will be handled by the main class
  }

  private handlePing(): void {
    this.send({ type: 'pong', timestamp: Date.now() });
  }

  private emitSensorData(sensorType: number, value: number): void {
    if (this.state.wsSubscriptions.has('sensor_data')) {
      const callbacks = this.state.wsSubscriptions.get('sensor_data')!;
      callbacks.forEach((callback: (data: any) => void) => callback({ type: sensorType, value }));
    }
  }

  private sendSubscription(topic: string): void {
    this.send({
      type: 'subscribe',
      topic: topic,
      timestamp: Date.now()
    });
  }

  private sendUnsubscription(topic: string): void {
    this.send({
      type: 'unsubscribe',
      topic: topic
    });
  }

  private queueMessage(data: any, type: 'json' | 'binary'): void {
    this.state.wsMessageQueue.push({
      data,
      timestamp: Date.now(),
      type,
      attempts: 0
    });
  }

  flushMessageQueue(): void {
    if (!this.state.wsConnected || this.state.wsMessageQueue.length === 0) return;
    
    const queue = [...this.state.wsMessageQueue];
    this.state.wsMessageQueue = [];
    
    for (const item of queue) {
      try {
        if (item.type === 'binary') {
          this.state.ws.send(item.data);
        } else {
          const message = typeof item.data === 'object' ? JSON.stringify(item.data) : item.data;
          this.state.ws.send(message);
        }
      } catch (error: any) {
        console.warn('[Dolphin] Failed to send queued WebSocket message:', error);
        if (item.attempts < 3) {
          item.attempts++;
          this.state.wsMessageQueue.push(item);
        }
      }
    }
  }
}