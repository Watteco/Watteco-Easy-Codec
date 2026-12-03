export const altoVisualModes = ['alto_config', 'height_config'] as const;
export type AltoVisualMode = typeof altoVisualModes[number];

export const altoVisualLayout = {
  alto_config: {
    cadence: [
      ['PeriodLow', 'PD1'], ['Distance1', 'D1'], ['PeriodMed', 'PD2'], ['Distance2', 'D2'], ['PeriodHigh', 'PD3'],
    ],
    alarms: { 1: ['AlarmLow', 'AD1'], 3: ['AlarmHigh', 'AD2'] },
    reference: undefined,
    panels: [
      ['@altoVisualThresholdSettings', ['DistanceHysteresis', 'DistanceOccurrences', 'AlarmDistanceHysteresis', 'AlarmDistanceOccurrences']],
      ['@altoVisualTilt', ['PeriodAngle', 'AlarmAngle', 'AlarmAngleHysteresis']],
      ['@altoVisualBatch', ['BatchDistanceResolution', 'BatchMagnitudeResolution']],
      ['@altoVisualSpeed', ['DistanceSpeedEnabled', 'SpeedHysteresis', 'SpeedOccurrences', 'BatchSpeedResolution', 'AlarmSpeedHysteresis', 'AlarmSpeedOccurrences']],
    ],
  },
  height_config: {
    cadence: [
      ['HeightHighInterval', 'PH3'], ['HeightH2', 'H2'], ['HeightMedInterval', 'PH2'], ['HeightH1', 'H1'], ['HeightLowInterval', 'PH1'],
    ],
    alarms: { 1: ['HeightUpperAlarm', 'AH2'], 3: ['HeightLowerAlarm', 'AH1'] },
    reference: 'TotalHeightCm',
    panels: [
      ['@altoVisualThresholdSettings', ['HeightHysteresis', 'HeightOccurrences', 'WetLevelAlarmGap', 'WetLevelAlarmCount']],
      ['@altoVisualTilt', ['WetTiltInterval', 'WetTiltThreshold', 'WetTiltGap']],
      ['@altoVisualBatch', ['WetLevelBatchResolution', 'WetMagnitudeBatchResolution']],
      ['@altoVisualSpeed', ['HeightSpeedEnabled', 'WetVelocityGap', 'WetVelocityCount', 'WetVelocityBatchResolution', 'WetVelocityAlarmGap', 'WetVelocityAlarmCount']],
    ],
  },
} as const;

export const altoVisualSpeedLayout = {
  alto_config: {
    cadence: [
      ['SpeedPeriodHigh', 'PV3'], ['Speed2', 'V2'], ['SpeedPeriodMed', 'PV2'], ['Speed1', 'V1'], ['SpeedPeriodLow', 'PV1'],
    ],
    alarms: { 1: ['AlarmSpeedHigh', 'AlVH'], 3: ['AlarmSpeedLow', 'AlVL'] },
  },
  height_config: {
    cadence: [
      ['WetVelocityUpperInterval', 'PV3'], ['WetVelocityV2', 'V2'], ['WetVelocityMiddleInterval', 'PV2'],
      ['WetVelocityV1', 'V1'], ['WetVelocityLowerInterval', 'PV1'],
    ],
    alarms: { 1: ['WetVelocityUpperAlarm', 'AlVH'], 3: ['WetVelocityLowerAlarm', 'AlVL'] },
  },
} as const;
