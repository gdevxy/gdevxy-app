export interface TimePlayed {
  /** Whole years. */
  readonly level: number;
  readonly totalSeconds: number;
  readonly levelSeconds: number;
}

const secondsBetween = (start: Date, end: Date) => Math.floor((end.getTime() - start.getTime()) / 1000);

function birthdayIn(year: number, born: Date): Date {
  const birthday = new Date(born);
  birthday.setUTCFullYear(year);
  return birthday;
}

export function timePlayed(born: Date, now: Date): TimePlayed {
  const thisYear = now.getUTCFullYear();
  const isAhead = birthdayIn(thisYear, born) > now;
  const lastBirthday = birthdayIn(isAhead ? thisYear - 1 : thisYear, born);
  return {
    level: lastBirthday.getUTCFullYear() - born.getUTCFullYear(),
    totalSeconds: secondsBetween(born, now),
    levelSeconds: secondsBetween(lastBirthday, now),
  };
}
