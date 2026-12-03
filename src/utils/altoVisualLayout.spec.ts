import { describe, expect, it } from 'vitest';
import altoIhm from "../../public/config/50-70-236-451-Alt'o-IHM.json";
import altoDev from "../../public/config/50-70-236-999-Alt'o-Dev.json";
import { altoVisualLayout, altoVisualModes, altoVisualSpeedLayout } from './altoVisualLayout';
import { getProductConfigurationFile } from './productMeasurements';

describe('Alt’O IHM', () => {
  it('resolves independently of the standard and Dev product references', () => {
    expect(getProductConfigurationFile('50-70-236-451')).toBe("50-70-236-451-Alt'o-IHM");
    expect(getProductConfigurationFile('50-70-236-999')).toBe("50-70-236-999-Alt'o-Dev");
    expect(getProductConfigurationFile('50-70-236-000')).toBe("50-70-236-Alt'o");
    expect(altoIhm.layout).toBe('alto-visual');
  });

  it.each(altoVisualModes)('exposes every %s setting once and uses the Dev field definitions', (mode) => {
    const layout = altoVisualLayout[mode];
    const speed = altoVisualSpeedLayout[mode];
    const fieldNames = [
      ...layout.cadence.map(([field]) => field),
      ...Object.values(layout.alarms).map(([field]) => field),
      ...speed.cadence.map(([field]) => field),
      ...Object.values(speed.alarms).map(([field]) => field),
      ...layout.panels.flatMap(([, fields]) => [...fields]),
      ...(layout.reference ? [layout.reference] : []),
    ];
    const configuredFields = altoIhm.general_params[mode].fields;
    expect(fieldNames.sort()).toEqual(Object.keys(configuredFields).sort());
    expect(configuredFields).toEqual(altoDev.general_params[mode].fields);
  });

  it('uses the same mode rules and ordered frame templates as Alt’O Dev', () => {
    expect(altoIhm.general_params.group_relationships).toEqual(altoDev.general_params.group_relationships);
    expect(altoIhm.general_params.cfg_block).toEqual(altoDev.general_params.cfg_block);
    for (const mode of altoVisualModes) {
      expect(altoIhm.general_params[mode].field_relationships).toEqual(altoDev.general_params[mode].field_relationships);
    }
    expect(altoIhm.general_params.height_config.height_range).toEqual(altoDev.general_params.height_config.height_range);
  });
});
