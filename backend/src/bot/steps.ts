import { handleEntryButton, handleEntryText } from "./entryFlow";
import type { BotSteps } from "./router";
import { handleClaim, handleClaimButton, handleSetup } from "./setupFlow";

/** The steps the live webhook uses. */
export const liveSteps: BotSteps = {
  setup: handleSetup,
  entry: handleEntryText,
  button: handleEntryButton,
  claim: handleClaim,
  claimButton: handleClaimButton,
};
