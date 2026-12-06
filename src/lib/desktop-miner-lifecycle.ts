import type { MinerLifecycleState } from "./desktop-companion.contract";

export type MinerLifecycleEvent =
  | { type: "USER_START"; consented: boolean; configurationValid: boolean }
  | { type: "PROCESS_STARTED"; ownedByCompanion: boolean }
  | { type: "USER_STOP" }
  | { type: "OWNED_PROCESS_EXITED" }
  | { type: "PROCESS_FAILED"; errorCode: string }
  | { type: "RESET_AFTER_ERROR"; processConfirmedStopped: boolean };

/**
 * Pure lifecycle guard for a visible desktop miner.
 * It does not launch, kill, or inspect operating-system processes.
 */
export function transitionMinerLifecycle(
  current: MinerLifecycleState,
  event: MinerLifecycleEvent,
): MinerLifecycleState {
  switch (event.type) {
    case "USER_START":
      if (current !== "idle" && current !== "stopped") {
        throw new Error("Miner can only start from idle or stopped.");
      }
      if (!event.consented) throw new Error("Explicit user consent is required to start mining.");
      if (!event.configurationValid) throw new Error("A valid miner configuration is required.");
      return "starting";

    case "PROCESS_STARTED":
      if (current !== "starting") throw new Error("Miner is not in the starting state.");
      if (!event.ownedByCompanion) {
        throw new Error("The companion may only manage a process it started and owns.");
      }
      return "running";

    case "USER_STOP":
      if (current !== "running" && current !== "starting") {
        throw new Error("Miner is not in a stoppable state.");
      }
      return "stopping";

    case "OWNED_PROCESS_EXITED":
      if (current !== "stopping") throw new Error("Only a stopping miner can be marked stopped.");
      return "stopped";

    case "PROCESS_FAILED":
      if (current !== "starting" && current !== "running" && current !== "stopping") {
        throw new Error("No active miner operation can fail.");
      }
      if (!/^[A-Z0-9_]{2,64}$/.test(event.errorCode)) {
        throw new Error("Invalid miner error code.");
      }
      return "error";

    case "RESET_AFTER_ERROR":
      if (current !== "error") throw new Error("Miner is not in an error state.");
      if (!event.processConfirmedStopped) {
        throw new Error("Confirm the owned process has stopped before resetting.");
      }
      return "stopped";
  }
}
