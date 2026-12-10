// Declarație minimă pentru `web-push` (fără @types): doar ce folosește server/push.ts
declare module 'web-push' {
  interface PushSubscription {
    endpoint: string;
    keys: { p256dh: string; auth: string };
  }
  const webpush: {
    setVapidDetails(subject: string, publicKey: string, privateKey: string): void;
    sendNotification(subscription: PushSubscription, payload?: string): Promise<unknown>;
  };
  export default webpush;
}
