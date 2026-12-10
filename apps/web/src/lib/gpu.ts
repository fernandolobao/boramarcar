/**
 * O navegador desenha WebGL2 numa placa de vídeo de verdade? Sem ela (SwiftShader, llvmpipe…, como
 * no CI) o shader roda no processador, esquenta a máquina e trava a página: os efeitos usam a
 * versão leve. `?aura=gl` força o WebGL e `?aura=classica` o desliga (para comparar e testar);
 * economia de dados também desliga. Calculado uma vez por página.
 */
let cached: boolean | null = null;

export function hasGpu(): boolean {
  if (cached !== null) return cached;
  cached = detect();
  return cached;
}

function detect() {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  if (params.get('aura') === 'classica') return false;
  const forced = params.get('aura') === 'gl';
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (connection?.saveData && !forced) return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: !forced });
    if (!gl) return false;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return forced || !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(renderer);
  } catch {
    return false;
  }
}
