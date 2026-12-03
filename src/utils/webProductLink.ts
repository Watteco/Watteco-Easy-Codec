export const WEB_SENSOR_QUERY_KEY = 'sensor';
export const WEB_PREVIEW_QUERY_KEY = 'preview';
export const WEB_EMBED_QUERY_KEY = 'embed';
export const WEB_FIXED_SENSOR_QUERY_KEY = 'fixedSensor';
export const EASY_CODEC_SELECTION_MESSAGE_TYPE = 'watteco.easy-codec.selection';
export const EASY_CODEC_DOWNLINKS_MESSAGE_TYPE = 'watteco.easy-codec.downlinks';

export type LinkableProduct = {
  file: string;
  category?: string;
};

export const isPreviewProduct = (product: LinkableProduct): boolean => product.category === 'PREVIEW';

export const listWebProducts = <Product extends LinkableProduct>(
  products: Product[],
  showPreview: boolean,
): Product[] => showPreview ? products : products.filter(product => !isPreviewProduct(product));

export type EasyCodecSelectionMessage = {
  type: typeof EASY_CODEC_SELECTION_MESSAGE_TYPE;
  sensor: string;
  configuration?: string;
};

export type EasyCodecDownlinksMessage = {
  type: typeof EASY_CODEC_DOWNLINKS_MESSAGE_TYPE;
  sensor: string;
  port: 125;
  frames: string[];
};

// Keep the public identifier strategy in one place. It currently follows the
// configuration key already shared by the product catalog and Easy Codec.
export const getProductLinkIdentifier = (product: LinkableProduct): string => product.file;

export const readProductLinkIdentifier = (value: unknown): string | null => {
  if (typeof value !== 'string') return null;
  const identifier = value.trim();
  return identifier || null;
};

export const findProductByLinkIdentifier = <Product extends LinkableProduct>(
  products: Product[],
  identifier: string | null,
): Product | null => {
  if (!identifier) return null;
  return products.find(product => getProductLinkIdentifier(product) === identifier) ?? null;
};

export const findFixedIframeProduct = <Product extends LinkableProduct>(
  products: Product[],
  fixedSensor: unknown,
  sensor: unknown,
  isFramed: boolean,
): Product | null => fixedSensor === '1' && isFramed
  ? findProductByLinkIdentifier(products, readProductLinkIdentifier(sensor))
  : null;

export const createEasyCodecSelectionMessage = (
  sensor: string,
  configuration?: string | null,
): EasyCodecSelectionMessage => ({
  type: EASY_CODEC_SELECTION_MESSAGE_TYPE,
  sensor,
  ...(configuration !== undefined ? { configuration: configuration ?? '' } : {}),
});

export const createEasyCodecDownlinksMessage = (
  sensor: string,
  frames: readonly string[],
): EasyCodecDownlinksMessage | null => {
  if (!sensor || !frames.length) return null;
  const hexFrames = frames.map(frame => frame.replace(/\s/g, ''));
  if (hexFrames.some(frame => !/^(?:[0-9A-Fa-f]{2})+$/.test(frame))) return null;
  return { type: EASY_CODEC_DOWNLINKS_MESSAGE_TYPE, sensor, port: 125, frames: hexFrames.map(frame => frame.toUpperCase()) };
};

export const getEmbeddingParentOrigin = (referrer: string): string | null => {
  if (!referrer) return null;

  try {
    const url = new URL(referrer);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.origin : null;
  } catch {
    return null;
  }
};

export const getDownlinkEmbeddingOrigin = (embed: unknown, isFramed: boolean, referrer: string): string | null =>
  embed === 'downlinks' && isFramed ? getEmbeddingParentOrigin(referrer) : null;

export const buildWebConfigurationShareUrl = (
  currentUrl: string,
  sensor: string,
  hash: string,
  embeddingReferrer = '',
): string => {
  const directUrl = new URL(currentUrl);
  directUrl.searchParams.set(WEB_SENSOR_QUERY_KEY, sensor);
  directUrl.hash = hash;

  if (!getEmbeddingParentOrigin(embeddingReferrer)) return directUrl.href;

  const parentUrl = new URL(embeddingReferrer);
  const isLoraHost = parentUrl.hostname === 'lora.watteco.fr';
  const isLoraContainer = parentUrl.pathname.replace(/\/+$/, '') === '/Lora'
    || parentUrl.searchParams.get('tool') === 'easy-codec';
  if (!isLoraHost && !isLoraContainer) return directUrl.href;

  parentUrl.pathname = '/Lora/';
  parentUrl.search = '';
  parentUrl.searchParams.set('tool', 'easy-codec');
  parentUrl.searchParams.set(WEB_SENSOR_QUERY_KEY, sensor);
  // The portal drops this parameter after restoring the configuration. Reopening
  // the link then reloads the portal, even if the iframe's source still matches.
  parentUrl.searchParams.set('shared', '1');
  parentUrl.hash = hash;
  return parentUrl.href;
};
