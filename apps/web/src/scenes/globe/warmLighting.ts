import * as Cesium from 'cesium'
import type { Scene } from 'cesium'

// Cesium exports these but leaves them out of the type definitions.
interface Program {
  _vertexShaderText: string
  _fragmentShaderText: string
  destroy(): void
}
const { ShaderProgram, _shadersBrdfLutGeneratorFS, _shadersViewportQuadVS } = Cesium as unknown as {
  ShaderProgram?: { fromCache(options: object): Program }
  _shadersBrdfLutGeneratorFS?: string
  _shadersViewportQuadVS?: string
}
const attributeLocations = { position: 0, textureCoordinates: 1 }

/**
 * Cesium computes a lighting table for the first model it draws. Compiling that shader can block
 * the page for most of a second, so compile a copy in the background. The browser then reuses the
 * result. Without the extension or Cesium's internals nothing happens here, only the pause stays.
 */
export function warmLighting(scene: Scene) {
  const { context } = scene as unknown as { context: { _gl: WebGL2RenderingContext } }
  const gl = context._gl
  if (!ShaderProgram || !_shadersBrdfLutGeneratorFS || !_shadersViewportQuadVS) return
  if (!gl.getExtension('KHR_parallel_shader_compile')) return
  const cesium = ShaderProgram.fromCache({
    context,
    vertexShaderSource: _shadersViewportQuadVS,
    fragmentShaderSource: _shadersBrdfLutGeneratorFS,
    attributeLocations,
  })
  const program = gl.createProgram()
  for (const [type, text] of [
    [gl.VERTEX_SHADER, cesium._vertexShaderText],
    [gl.FRAGMENT_SHADER, cesium._fragmentShaderText],
  ] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, text)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  for (const [name, location] of Object.entries(attributeLocations))
    gl.bindAttribLocation(program, location, name)
  // Asking for the result would wait for it, so leave it with the browser.
  gl.linkProgram(program)
  cesium.destroy()
}
