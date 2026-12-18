/** How much time each player has. The increment is added to the mover's clock after every accepted move. */
export type TimeControl =
  | { unlimited: true }
  | { unlimited: false; baseSeconds: number; incrementSeconds: number };

/** Time class stored in `rooms.time_control`. */
export type TimeControlKey = 'none' | 'blitz' | 'rapid' | 'custom';

/**
 * Time control as sent between clients. The last two fields are missing in
 * messages from older versions, which know no increment and write "no limit"
 * as 9999 seconds.
 */
export interface TimeControlWire {
  timeControlSeconds: number;
  incrementSeconds?: number;
  unlimited?: boolean;
}
