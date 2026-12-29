export interface Clipboard {
  /** False when the visitor's browser refuses. */
  copy(text: string): Promise<boolean>;
}
