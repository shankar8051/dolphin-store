// src/platform/iot.ts
export class IoTPlatform {
  private config: any;
  private state: any;
  private socket: any;

  constructor(config: any, state: any, socket: any) {
    this.config = config;
    this.state = state;
    this.socket = socket;
  }

  sendSensorBatch(readings: Array<{sensorId?: number, value: number}>, options: any = {}): any {
    // Optimized binary format for IoT sensors
    const buffer = new ArrayBuffer(1 + (readings.length * 5));
    const view = new DataView(buffer);
    
    view.setUint8(0, readings.length);
    
    readings.forEach((reading, index) => {
      const offset = 1 + (index * 5);
      view.setUint8(offset, reading.sensorId || 0);
      view.setFloat32(offset + 1, reading.value, true);
    });
    
    return {
      buffer,
      endpoint: options.endpoint || '/iot/sensor-batch',
      headers: {
        'X-Data-Format': 'iot_binary_v1',
        'X-Device-ID': this.config.deviceId,
        ...options.headers
      },
      priority: options.priority || 'high'
    };
  }

  streamSensorData(sensorId: number, interval: number = 1000): {start: () => void; stop: () => void} {
    let streamInterval: any = null;
    let isStreaming = false;
    
    const start = (): void => {
      if (isStreaming) return;
      isStreaming = true;
      
      streamInterval = setInterval(() => {
        if (this.state.wsConnected) {
          const sensorData = {
            type: 'sensor_data',
            sensorId: sensorId,
            timestamp: Date.now(),
            value: Math.random() * 100,
            battery: 85
          };
          
          this.socket.send(sensorData);
        }
      }, interval);
    };
    
    const stop = (): void => {
      isStreaming = false;
      if (streamInterval) {
        clearInterval(streamInterval);
        streamInterval = null;
      }
    };
    
    return { start, stop };
  }
}