/**
 * The words of an error, to show the user. A call to Go rejects with an Error
 * whose message is Go's; anything else thrown is shown as it is.
 */
export const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));
