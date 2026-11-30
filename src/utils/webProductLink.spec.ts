import { describe, expect, it } from 'vitest';
import {
  EASY_CODEC_SELECTION_MESSAGE_TYPE,
  buildWebConfigurationShareUrl,
  createEasyCodecSelectionMessage,
  findProductByLinkIdentifier,
  getEmbeddingParentOrigin,
  getProductLinkIdentifier,
  listWebProducts,
  readProductLinkIdentifier,
} from '@/utils/webProductLink';

describe('webProductLink', () => {
  const products = [
    { file: "50-70-205-232-HygroTemp'O", name: "HygroTemp'O" },
    { file: '50-70-080-Modbus', name: 'Modbus' },
  ];

  it('uses the configuration file key as the current public identifier', () => {
    expect(getProductLinkIdentifier(products[0])).toBe("50-70-205-232-HygroTemp'O");
  });

  it('reads one non-empty query value', () => {
    expect(readProductLinkIdentifier(' 50-70-080-Modbus ')).toBe('50-70-080-Modbus');
    expect(readProductLinkIdentifier(['50-70-080-Modbus'])).toBeNull();
    expect(readProductLinkIdentifier('')).toBeNull();
  });

  it('only resolves an exact known product identifier', () => {
    expect(findProductByLinkIdentifier(products, '50-70-080-Modbus')).toEqual(products[1]);
    expect(findProductByLinkIdentifier(products, '../AvailableProductList')).toBeNull();
    expect(findProductByLinkIdentifier(products, null)).toBeNull();
  });

  it('lists and resolves PREVIEW products only when the web preview is enabled', () => {
    const beta = { file: 'pulse-senso-neo', category: 'BETA' };
    const preview = { file: 'alto-dev', category: 'PREVIEW' };
    const catalog = [...products, beta, preview];
    const publicProducts = listWebProducts(catalog, false);

    expect(publicProducts).toEqual([...products, beta]);
    expect(findProductByLinkIdentifier(publicProducts, preview.file)).toBeNull();
    expect(findProductByLinkIdentifier(listWebProducts(catalog, true), preview.file)).toEqual(preview);
  });

  it('builds the selection message contract', () => {
    expect(createEasyCodecSelectionMessage('50-70-080-Modbus')).toEqual({
      type: EASY_CODEC_SELECTION_MESSAGE_TYPE,
      sensor: '50-70-080-Modbus',
    });
    expect(createEasyCodecSelectionMessage('50-70-080-Modbus', 'v1.abc')).toEqual({
      type: EASY_CODEC_SELECTION_MESSAGE_TYPE,
      sensor: '50-70-080-Modbus',
      configuration: 'v1.abc',
    });
    expect(createEasyCodecSelectionMessage('50-70-080-Modbus', null)).toEqual({
      type: EASY_CODEC_SELECTION_MESSAGE_TYPE,
      sensor: '50-70-080-Modbus',
      configuration: '',
    });
  });

  it('derives an exact HTTP origin from the embedding page', () => {
    expect(getEmbeddingParentOrigin('https://lora.watteco.fr/Lora/?tool=easy-codec'))
      .toBe('https://lora.watteco.fr');
    expect(getEmbeddingParentOrigin('http://localhost:5173/container'))
      .toBe('http://localhost:5173');
    expect(getEmbeddingParentOrigin('javascript:alert(1)')).toBeNull();
    expect(getEmbeddingParentOrigin('not a URL')).toBeNull();
  });

  it('uses the Lora portal even when the iframe only receives its origin', () => {
    const url = buildWebConfigurationShareUrl(
      'https://support.watteco.com/Tools/EasyCodec/tabs/downlink?sensor=old',
      products[0].file,
      '#config=v1.abc',
      'https://lora.watteco.fr/',
    );

    const shareUrl = new URL(url);
    expect(shareUrl.origin + shareUrl.pathname).toBe('https://lora.watteco.fr/Lora/');
    expect(Object.fromEntries(shareUrl.searchParams)).toEqual({
      tool: 'easy-codec',
      sensor: products[0].file,
      shared: '1',
    });
    expect(shareUrl.hash).toBe('#config=v1.abc');
  });

  it.each(['', 'https://example.test/'])('uses the direct link for referrer %j', referrer => {
    expect(buildWebConfigurationShareUrl(
      'https://support.watteco.com/Tools/EasyCodec/tabs/downlink?sensor=old#config=v1.old',
      products[1].file,
      '#config=v1.abc',
      referrer,
    )).toBe('https://support.watteco.com/Tools/EasyCodec/tabs/downlink?sensor=50-70-080-Modbus#config=v1.abc');
  });
});
