/**
 * Iluminación de la cámara del mundo, antes de la máscara de oscuridad.
 * Una única pasada con cinco muestras. El HUD y el radio de visión no se tocan.
 */
const fragment = `
// Relieve de la superficie a partir de las diferencias de luminancia.
// Las coordenadas de las luces están en unidades del mapa, independientes del zoom.
precision highp float;
uniform sampler2D uMainSampler;
uniform vec2 uResolution;
uniform vec4 uView;
uniform vec4 uFocus;
uniform vec4 uFire;
uniform vec4 uSecond;
varying vec2 outTexCoord;
const vec3 Y = vec3(.24,.66,.10);

vec3 bounce(vec3 n, vec2 pos, vec4 light) {
  vec2 rel = (light.xy-pos)*light.z;
  float falloff = max(0.,1.-dot(rel,rel));
  vec3 ray = normalize(vec3(rel,.48));
  float diff = dot(ray.xy,n.xy);
  float h = max(dot(n,normalize(ray+vec3(0.,0.,1.))),0.);
  h *= h; h *= h; h *= h; h *= h;
  vec3 color = light.w>0. ? vec3(1.,.51,.18) : vec3(.35,.76,1.);
  return color * abs(light.w)*falloff*falloff*(.30*diff + .115*h + .025);
}

void main() {
  vec2 uv=outTexCoord;
  vec2 pos=uView.xy + vec2(uv.x,1.-uv.y)*uResolution*uView.z;
  vec2 ox=vec2(uView.w/uResolution.x,0.);
  vec2 oy=vec2(0.,uView.w/uResolution.y);
  vec4 raw=texture2D(uMainSampler,uv);
  vec3 col=raw.rgb;
  vec3 west=texture2D(uMainSampler,uv-ox).rgb;
  vec3 east=texture2D(uMainSampler,uv+ox).rgb;
  vec3 north=texture2D(uMainSampler,uv+oy).rgb;
  vec3 south=texture2D(uMainSampler,uv-oy).rgb;
  vec3 avg=(west+east+north+south)*.25;
  float luma=dot(col,Y);
  vec3 n=normalize(vec3(dot(west-east,Y),dot(north-south,Y),.34));
  vec2 dist=(uFocus.xy-pos)*uFocus.z;
  float intensity=max(0.,1.-dot(dist,dist));
  vec3 ray=normalize(vec3(dist,.44));
  float facing=dot(ray.xy,n.xy);
  float spec=max(dot(n,normalize(ray+vec3(0.,0.,1.))),0.);
  spec*=spec; spec*=spec; spec*=spec; spec*=spec; spec*=spec;
  float mask=smoothstep(.04,.31,luma)*(1.-smoothstep(.59,.98,luma));
  vec3 sheen=vec3(.51,.83,1.)*intensity*(.28*facing+.117*spec+.012);
  sheen+=bounce(n,pos,uFire)+bounce(n,pos,uSecond);
  col+=clamp((col-avg)*.34,vec3(-.052),vec3(.065));
  // Azul de ambiente y luz de recorte. El contraste se reduce en los blancos.
  vec3 cold=vec3(.78,.97,1.105);
  col*=mix(cold,vec3(1.055,1.035,1.01),min(1.,luma*1.78+intensity*.39));
  col+=mask*(sheen + vec3(.025,.055,.086)*dot(n.xy,vec2(-.46,-.89)));
  col+=max(avg-.62,vec3(0.))*.14;
  col+=col*(1.-col)*(col-.46)*.65;
  col+=vec3(.007,.017,.031)*(1.-luma);
  gl_FragColor=vec4(clamp(col,0.,1.)*raw.a,raw.a);
}
`;

const pipelineKey = 'HuntedSurface';
export function lightSurfaces(scene) {
  const renderer = scene.game.renderer;
  if (renderer.type !== Phaser.WEBGL || scene.mode !== 'play') return;
  const manager = renderer.pipelines;
  if (!manager.postPipelineClasses.has(pipelineKey)) {
    const gl = renderer.gl;
    if (!gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT)?.precision) return;
    class SurfaceLight extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline {
      constructor(game) {
        super({ game, renderTarget: true, fragShader: fragment });
      }

      light(name, source, weight) {
        if (!source) {
          this.set4f(name, 0, 0, 1, 0);
          return;
        }
        const warm = source.kind === 'fire' || source.kind === 'lamp';
        const power = source.kind === 'fluor' ? source.glow.alpha / .23 : source.glow.alpha / .46;
        this.set4f(name, source.x, source.y, 1 / source.r, (warm ? 1 : -.75) * weight * power);
      }

      onDraw(target) {
        const cam = this.gameObject;
        const world = cam.scene;
        const view = cam.worldView;
        const focus = world.lightFocus();
        const zoom = cam.zoom;
        this.set2f('uResolution', target.width, target.height);
        this.set4f('uView', view.x, view.y, 1 / zoom, Math.max(1, zoom * .89));
        this.set4f('uFocus', focus.x, focus.y, 1 / focus.r, 0);
        // Fundido al cambiar de foco para que los reflejos no salten entre faroles.
        let first = null, second = null, a = 0, b = 0, cutoff = 0;
        for (const l of world.world.lights) {
          const d = Math.hypot(l.x - focus.x, l.y - focus.y);
          const weight = Math.max(0, 1 - d / (focus.r + l.r));
          if (weight > a) {
            cutoff = b; b = a; a = weight;
            second = first; first = l;
          } else if (weight > b) {
            cutoff = b; b = weight; second = l;
          } else if (weight > cutoff) cutoff = weight;
        }
        this.light('uFire', first, Math.min(1, (a - cutoff) * 4));
        this.light('uSecond', second, Math.min(1, (b - cutoff) * 4));
        this.bindAndDraw(target);
      }
    }
    manager.addPostPipeline(pipelineKey, SurfaceLight);
  }
  scene.cameras.main.setPostPipeline(pipelineKey);
}
