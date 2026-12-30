/** Words that only repeat what the eyes can see are for screen readers. */
export type Audience = 'everyone' | 'screen-readers';

export interface Announcer {
  announce(text: string, audience?: Audience): void;
}
