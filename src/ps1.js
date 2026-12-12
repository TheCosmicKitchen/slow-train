// PS1 look. Everything three.js draws goes through this:
//  - a low-res framebuffer (270 lines by default), blown up with no smoothing
//  - vertices snapped to that pixel grid (the wobble), textures half-affine (the swim)
//  - a pixel-sized grime pattern on every surface, so flat colours stop looking like vector art
//  - 15-bit colour with an ordered (Bayer) dither, like the console's framebuffer
// ?hd turns it all off, ?px=240 picks the number of lines.
import * as THREE from 'three';

const Q = new URLSearchParams(location.search);
export const PS1 = !Q.has('hd');
export const LINES = Math.max(120, +(Q.get('px') || 270));
const AFFINE = 0; // affine "swim" off: on big floor quads it made the ground swirl as you moved (nauseating). Snapping and dither stay.

// Patch the shared shader chunks once, before anything compiles.
export function installPS1Chunks(aspect) {
  if (!PS1) return;
  const C = THREE.ShaderChunk, L = THREE.ShaderLib;
  const gx = Math.round(LINES * aspect / 2).toFixed(1), gy = (LINES / 2).toFixed(1);
  C.common += `
varying vec3 vPsPos;   // surface position in metres (object rotated and scaled, not moved: no sliding while the world scrolls)
varying vec3 vPsAff;   // uv * w, w: for affine texturing
varying float vPsGrime;
`;
  C.project_vertex += `
#if !defined( DEPTH_PACKING ) && !defined( DISTANCE )
  // floors stay put: our ground is layered (sand, cobbles, tiles, paths a centimetre apart) and snapped layers z-fight
  { vec4 p = gl_Position; vec2 grid = vec2( ${gx}, ${gy} );
    float up = abs( normalize( mat3( modelMatrix ) * normal + vec3( 0.0, 1e-6, 0.0 ) ).y );
    if ( p.w > 0.0 && up < 0.9 ) { p.xy = floor( p.xy / p.w * grid + 0.5 ) / grid * p.w; gl_Position = p; } }
#endif
{ vec4 ps = vec4( transformed, 0.0 );
#ifdef USE_BATCHING
  ps = batchingMatrix * ps;
#endif
#ifdef USE_INSTANCING
  ps = instanceMatrix * ps;
#endif
  vPsPos = ( modelMatrix * ps ).xyz; }
#ifdef USE_MAP
  vPsAff = vec3( vMapUv * gl_Position.w, gl_Position.w );
#else
  vPsAff = vec3( 0.0 );
#endif
#ifdef USE_SKINNING
  vPsGrime = 0.35;
#else
  vPsGrime = 1.0;
#endif
`;
  C.map_fragment = C.map_fragment.replace('texture2D( map, vMapUv )',
    `texture2D( map, vPsAff.z > 0.0 ? mix( vMapUv, vPsAff.xy / vPsAff.z, ${AFFINE.toFixed(2)} ) : vMapUv )`);
  C.color_fragment += `
if ( vPsGrime > 0.0 ) {
  vec3 n = abs( normalize( cross( dFdx( vPsPos ), dFdy( vPsPos ) ) ) );
  vec2 q = n.y > max( n.x, n.z ) ? vPsPos.xz : ( n.x > n.z ? vPsPos.zy : vPsPos.xy );
  vec2 c1 = mod( floor( q * 7.0 ), 512.0 ), c2 = mod( floor( q * 1.75 ), 512.0 );
  float h1 = fract( sin( dot( c1, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
  float h2 = fract( sin( dot( c2, vec2( 39.3468, 11.135 ) ) ) * 24634.6345 );
  diffuseColor.rgb *= 1.0 + vPsGrime * ( 0.16 * ( h1 - 0.5 ) + 0.12 * ( h2 - 0.5 ) );
}
`;
  // sprites (the text signs) don't run project_vertex: give them plain uvs
  L.sprite.vertexShader = L.sprite.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n\tvPsAff = vec3( 0.0 ); vPsGrime = 0.0; vPsPos = vec3( 0.0 );');
}

// Sharp texels, no mip blur: run over a scene after it's built.
export function crunch(root) {
  if (!PS1) return;
  root.traverse(o => {
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of ms) for (const k of ['map', 'emissiveMap']) {
      const t = m[k]; if (!t || t.userData.ps1) continue;
      t.userData.ps1 = true; t.magFilter = THREE.NearestFilter;
      if (t.minFilter !== THREE.NearestFilter) t.minFilter = THREE.NearestMipmapNearestFilter;
      t.anisotropy = 1; t.needsUpdate = true;
    }
  });
}

// The low-res pass and the blow-up with dither.
export function makePS1(renderer) {
  if (!PS1) return { render: (s, c) => renderer.render(s, c), resize() {} };
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true });
  const mat = new THREE.ShaderMaterial({
    uniforms: { tex: { value: rt.texture }, res: { value: new THREE.Vector2(4, 4) } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
    fragmentShader: `
      uniform sampler2D tex; uniform vec2 res; varying vec2 vUv;
      float bayer( vec2 p ) {
        int x = int( mod( p.x, 4.0 ) ), y = int( mod( p.y, 4.0 ) ), i = x + y * 4;
        int m[16] = int[16]( 0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5 );
        return ( float( m[i] ) + 0.5 ) / 16.0;
      }
      vec3 toSRGB( vec3 c ) { return mix( c * 12.92, 1.055 * pow( c, vec3( 1.0 / 2.4 ) ) - 0.055, step( 0.0031308, c ) ); }
      void main() {
        vec2 px = floor( vUv * res );
        vec3 c = toSRGB( clamp( texture2D( tex, ( px + 0.5 ) / res ).rgb, 0.0, 1.0 ) );
        c = mix( vec3( dot( c, vec3( 0.299, 0.587, 0.114 ) ) ), c, 0.9 );   // a touch less saturated
        c = ( c - 0.5 ) * 1.06 + 0.5;                                         // and a touch more contrast
        c = floor( clamp( c, 0.0, 1.0 ) * 31.0 + bayer( px ) ) / 31.0;       // 5 bits a channel, dithered
        gl_FragColor = vec4( c, 1.0 );
      }`,
    depthTest: false, depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false;
  const post = new THREE.Scene(); post.add(quad);
  const cam = new THREE.Camera();
  const resize = () => {
    const h = LINES, w = Math.round(LINES * innerWidth / innerHeight);
    rt.setSize(w, h); mat.uniforms.res.value.set(w, h);
  };
  resize();
  return {
    rt, resize,
    render(scene, camera) {
      const prev = renderer.getRenderTarget();
      renderer.setRenderTarget(rt); renderer.render(scene, camera);
      renderer.setRenderTarget(prev); renderer.render(post, cam);
    },
  };
}
