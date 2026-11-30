import { deriveDevEuiFromDeviceName } from '@/utils/BLE/deviceIdentity';

// Existing shared OSA key used by the supported BLE workflows.
export const SHARED_OTA_APP_KEY_HEX = '2B7E151628AED2A6ABF7158809CF4F3C';

export function getDeviceDevEui(device?: { devEui?: string; name?: string } | null): string {
  return device?.devEui || deriveDevEuiFromDeviceName(device?.name) || '';
}
