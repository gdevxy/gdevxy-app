/** Something that a die can drop. */
export interface Item {
  readonly name: string;
  readonly type: string;
  readonly properties: readonly string[];
  readonly requirement: string;
}
