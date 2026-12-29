const LONGEST_HISTORY = 50;

/** What was submitted before. `older` and `newer` take what the prompt holds and return what it should hold. */
export interface History {
  remember(input: string): void;
  older(draft: string): string;
  newer(draft: string): string;
}

export function createHistory(): History {
  const inputs: string[] = [];
  let place = 0;
  let unfinished = '';

  return {
    remember(input) {
      if (input.trim() && input !== inputs.at(-1)) inputs.push(input);
      if (inputs.length > LONGEST_HISTORY) inputs.shift();
      place = inputs.length;
      unfinished = '';
    },
    older(draft) {
      if (place === inputs.length) unfinished = draft;
      place = Math.max(0, place - 1);
      return inputs[place] ?? draft;
    },
    newer(draft) {
      if (place === inputs.length) return draft;
      place += 1;
      return inputs[place] ?? unfinished;
    },
  };
}
