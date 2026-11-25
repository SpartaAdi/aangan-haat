/** PushAdapter — Web Push (VAPID) arrives in S6. iOS shows push only after Add to Home Screen. */
export interface PushAdapter {
  isSupported(): boolean;
  subscribe(): Promise<{ endpoint: string } | null>;
  unsubscribe(): Promise<void>;
}

export class FakePushAdapter implements PushAdapter {
  subscribed = false;
  isSupported() {
    return true;
  }
  async subscribe() {
    this.subscribed = true;
    return { endpoint: "https://push.example.invalid/fake" };
  }
  async unsubscribe() {
    this.subscribed = false;
  }
}
