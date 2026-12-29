import type { WorldId } from '../stage/world-id.ts';

export interface Link {
  readonly label: string;
  readonly href: string;
  readonly kind: 'account' | 'site' | 'source' | 'install';
}

export interface Account extends Link {
  readonly id: 'email' | 'linkedin' | 'github';
}

export interface Project {
  readonly id: Exclude<WorldId, 'card' | 'drop'>;
  readonly name: string;
  readonly headline: string;
  readonly body: string;
  readonly aside?: string;
  readonly links: readonly Link[];
  readonly action: string;
}

export interface Person {
  readonly name: string;
  readonly handle: string;
  readonly role: string;
  readonly employer: string;
  readonly tagline: string;
  readonly place: string;
  readonly born: Date;
}

export interface Profile {
  readonly person: Person;
  readonly accounts: readonly Account[];
  readonly projects: readonly Project[];
}
