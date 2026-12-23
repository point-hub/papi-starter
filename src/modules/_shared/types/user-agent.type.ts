/**
 * Parsed user agent information for a request.
 *
 * Each field is `undefined` when the user agent string doesn't provide it.
 */
export interface IUserAgent {
  /** Browser information. */
  browser: {
    /** Browser type, for example `crawler` or `inapp`. */
    type: string | undefined;

    /** Browser name, for example `Chrome` or `Safari`. */
    name: string | undefined;

    /** Browser version, for example `124.0.0.0`. */
    version: string | undefined;
  };

  /** Operating system information. */
  os: {
    /** Operating system name, for example `Windows` or `iOS`. */
    name: string | undefined;

    /** Operating system version, for example `10` or `17.4`. */
    version: string | undefined;
  };

  /** Device information. */
  device: {
    /** Device type, for example `mobile`, `tablet`, or `smarttv`. */
    type: string | undefined;

    /** Device model, for example `iPhone` or `Pixel 8`. */
    model: string | undefined;

    /** Device vendor, for example `Apple` or `Samsung`. */
    vendor: string | undefined;
  };
}