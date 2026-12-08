/**
 * Resolve caminhos estáticos da pasta public/ respeitando o base path do Vite
 * (funciona igualmente em "/", Cloudflare Pages e subdiretórios do GitHub Pages).
 */
export function publicAsset(relativePath: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const cleanRel = relativePath.replace(/^\/+/, '');
  return `${base.endsWith('/') ? base : `${base}/`}${cleanRel}`;
}

const svgDataUrlCache = new Map<string, string>();

/**
 * Pré-carrega um arquivo SVG estático como Data URL Base64.
 * Indispensável para que `html-to-image` renderize `<image href="..." />` dentro de SVGs
 * em alta resolução (2.5x) sem bloqueio de sub-recursos externos pelo navegador.
 */
export async function loadSvgAsDataUrl(relativePath: string): Promise<string> {
  const url = publicAsset(relativePath);
  const cached = svgDataUrlCache.get(url);
  if (cached) return cached;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Falha ao carregar recurso SVG: ${url}`);
  }

  const svgText = await response.text();
  const utf8Bytes = new TextEncoder().encode(svgText);
  let binary = '';
  for (let i = 0; i < utf8Bytes.length; i++) {
    binary += String.fromCharCode(utf8Bytes[i]);
  }
  const dataUrl = `data:image/svg+xml;base64,${btoa(binary)}`;
  svgDataUrlCache.set(url, dataUrl);
  return dataUrl;
}

/**
 * Redimensiona e otimiza o logo da clínica para Base64 PNG compacto (máx. 420px),
 * preservando transparência e mantendo o IndexedDB e o arquivo JSON leves.
 */
export async function resizeLogoToDataUrl(
  file: File,
  maxDimension = 420
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selecione um arquivo de imagem válido (PNG, JPG, SVG ou WebP).');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Falha ao ler arquivo de imagem.'));
    reader.readAsDataURL(file);
  });

  if (file.type === 'image/svg+xml' && file.size <= 120 * 1024) {
    return rawDataUrl;
  }

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error('Não foi possível decodificar a imagem do logo.'));
    element.src = rawDataUrl;
  });

  let width = img.naturalWidth || maxDimension;
  let height = img.naturalHeight || maxDimension;

  if (width > maxDimension || height > maxDimension) {
    const ratio = Math.min(maxDimension / width, maxDimension / height);
    width = Math.max(1, Math.round(width * ratio));
    height = Math.max(1, Math.round(height * ratio));
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return rawDataUrl;

  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL('image/png', 0.92);
}
