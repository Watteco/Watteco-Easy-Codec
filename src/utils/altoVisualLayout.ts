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
      ['@altoVisualSpeed', ['DistanceSpeedEnabled', 'Speed1', 'Speed2', 'SpeedHysteresis', 'SpeedOccurrences', 'SpeedPeriodLow', 'SpeedPeriodMed', 'SpeedPeriodHigh', 'BatchSpeedResolution', 'AlarmSpeedLow', 'AlarmSpeedHigh', 'AlarmSpeedHysteresis', 'AlarmSpeedOccurrences']],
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
      ['@altoVisualSpeed', ['HeightSpeedEnabled', 'WetVelocityV1', 'WetVelocityV2', 'WetVelocityGap', 'WetVelocityCount', 'WetVelocityLowerInterval', 'WetVelocityMiddleInterval', 'WetVelocityUpperInterval', 'WetVelocityBatchResolution', 'WetVelocityLowerAlarm', 'WetVelocityUpperAlarm', 'WetVelocityAlarmGap', 'WetVelocityAlarmCount']],
    ],
  },
} as const;
