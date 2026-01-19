// src/platform/mobile.ts
export class MobilePlatform {
  private storage: any;

  constructor(storage: any) {
    this.storage = storage;
  }

  async sendImage(imageUri: string, endpoint: string = '/upload'): Promise<any> {
    const formData = new FormData();
    
    formData.append('image', {
      uri: imageUri,
      type: 'image/jpeg',
      name: 'photo.jpg'
    } as any);
    
    // Return promise that will be handled by request manager
    return { formData, endpoint };
  }

  async ensureQueuePersisted(): Promise<void> {
    try {
      // Force AsyncStorage flush on React Native
      if (typeof AsyncStorage !== 'undefined' && AsyncStorage.flushGetRequests) {
        AsyncStorage.flushGetRequests();
      }
    } catch (error: any) {
      console.warn('[Dolphin] Mobile queue persistence failed:', error);
    }
  }

  static isAvailable(): boolean {
    return typeof AsyncStorage !== 'undefined';
  }
}