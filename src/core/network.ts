// src/core/network.ts
export class NetworkManager {
  private state: any;

  constructor(state: any) {
    this.state = state;
    this.setupNetworkDetection();
  }

  private setupNetworkDetection(): void {
    if (typeof navigator === 'undefined') return;
    
    this.state.online = navigator.onLine;
    
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        this.state.online = true;
        this.emitOnline();
      });
      
      window.addEventListener('offline', () => {
        this.state.online = false;
        this.emitOffline();
      });
    }
  }

  isOnline(): boolean {
    return this.state.online;
  }

  isOffline(): boolean {
    return !this.state.online;
  }

  setOnline(value: boolean): void {
    this.state.online = value;
    if (value) {
      this.emitOnline();
    } else {
      this.emitOffline();
    }
  }

  private emitOnline(): void {
    // Event will be handled by main class
  }

  private emitOffline(): void {
    // Event will be handled by main class
  }

  static hasNetworkAPI(): boolean {
    return typeof navigator !== 'undefined' && 'onLine' in navigator;
  }
}