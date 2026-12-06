export type OperatingSystem = "windows" | "macos" | "linux";
export type DeviceInput = { deviceName: string; operatingSystem: OperatingSystem };

const PAIRING_CODE_PATTERN = /^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function cleanDeviceInput(data: DeviceInput): DeviceInput {
  if (
    !data ||
    typeof data.deviceName !== "string" ||
    data.deviceName.trim().length < 1 ||
    data.deviceName.trim().length > 80
  ) {
    throw new Error("Device name must contain 1–80 characters.");
  }
  if (!["windows", "macos", "linux"].includes(data.operatingSystem)) {
    throw new Error("Unsupported desktop operating system.");
  }
  return { deviceName: data.deviceName.trim(), operatingSystem: data.operatingSystem };
}

export function validatePairingCode(code: unknown): string {
  if (typeof code !== "string" || !PAIRING_CODE_PATTERN.test(code)) {
    throw new Error("Enter the 8-character pairing code shown on your desktop.");
  }
  return code;
}

export function validateChallengeSecret(secret: unknown): string {
  if (typeof secret !== "string" || secret.length < 40 || secret.length > 100) {
    throw new Error("Invalid device challenge secret.");
  }
  return secret;
}

export function validateDeviceCredential(credential: unknown): string {
  if (typeof credential !== "string" || credential.length < 40 || credential.length > 100) {
    throw new Error("Invalid device credential.");
  }
  return credential;
}

export function validateDeviceId(deviceId: unknown): string {
  if (typeof deviceId !== "string" || !UUID_PATTERN.test(deviceId)) {
    throw new Error("Invalid device identifier.");
  }
  return deviceId;
}
