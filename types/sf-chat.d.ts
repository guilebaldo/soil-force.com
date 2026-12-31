export {};

declare global {
  interface Window {
    sfOpenChatChooser?: () => void;
  }
}