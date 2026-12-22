import { unstable_rethrow } from "next/navigation";

export const SAVE_FAILED = "Couldn't save. Check your connection and try again.";

/**
 * Runs a server action from the browser. A call that never got through, such
 * as with no signal, gives `failed` instead of throwing, because an uncaught
 * error would replace the whole page.
 */
export async function trySave<T, F>(save: () => Promise<T>, failed: F): Promise<T | F> {
  try {
    return await save();
  } catch (err) {
    // A redirect after a save also arrives as an error.
    unstable_rethrow(err);
    return failed;
  }
}
