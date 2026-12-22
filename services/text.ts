// plural(1, 'day') → "day", plural(2, 'day') → "days"
export const plural = (count: number, word: string) => (count === 1 ? word : `${word}s`);

export const megabytes = (bytes: number) => `${(bytes / 1e6).toFixed(1)} MB`;
