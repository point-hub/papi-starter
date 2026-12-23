/**
 * Formats a duration in seconds into a human-readable uptime string.
 *
 * Displays days, hours, minutes, and seconds. Units with zero values
 * are omitted, except seconds, which are always included.
 *
 * @param seconds - Duration in seconds.
 * @returns Formatted uptime string.
 *
 * @example
 * ```typescript
 * formatUptime(93784); // '1d 2h 3m 4s'
 * formatUptime(3600);  // '1h 0s'
 * formatUptime(65);    // '1m 5s'
 * formatUptime(0);     // '0s'
 * ```
 */
export const formatUptime = (seconds: number): string => {
  const days = Math.floor(seconds / (3600 * 24));
  seconds %= 3600 * 24;
  const hours = Math.floor(seconds / 3600);
  seconds %= 3600;
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);

  let output = '';
  if (days > 0) output += `${days}d `;
  if (hours > 0) output += `${hours}h `;
  if (minutes > 0) output += `${minutes}m `;
  output += `${remainingSeconds}s`;

  return output.trim();
};