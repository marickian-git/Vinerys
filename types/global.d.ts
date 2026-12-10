// Extensii ale obiectelor globale din browser, folosite de PWA (6.1)
export {};

declare global {
  interface Window {
    /** Recunoașterea vocală (Chrome / Safari), pentru adăugarea rapidă */
    SpeechRecognition?: any;
    webkitSpeechRecognition?: any;
    /** Evenimentul beforeinstallprompt, păstrat de ServiceWorkerRegister pentru Setări → Aplicația pe telefon */
    __vinerysInstall?: (Event & { prompt: () => void; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }) | null;
  }
  interface Navigator {
    /** Safari pe iOS: aplicația rulează de pe ecranul principal */
    standalone?: boolean;
  }
}
