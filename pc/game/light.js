// Солнце ПК-версии: три слоя теней (вблизи резко, вдали крупно), край тени размывается с расстоянием, как в жизни.
// Работает через общие куски шейдеров three.js, поэтому действует сразу на все материалы игры.
export const EXT = [13, 44, 150], RANGE = 260; // полуширина слоёв и глубина, метры

let done = false;
export function installShadows(THREE) {
  if (done) return; done = true; const S = THREE.ShaderChunk;
  // На стыке граней сглаженная нормаль бывает нулевой, и деление на её длину даёт «не число»: чёрную точку, которая потом
  // расползается по отражениям и всему кадру. Делим осторожно, а совсем пустую нормаль разворачиваем к глазу
  { const a = "vec3 normal = normalize( vNormal );"; if (!S.normal_fragment_begin.includes(a)) console.warn("[hapuga] нормали: строка шейдера изменилась"); S.normal_fragment_begin = S.normal_fragment_begin.replace(a, "vec3 normal = vNormal / max( length( vNormal ), 1e-5 ); if ( dot( normal, normal ) < 0.25 ) normal = normalize( vViewPosition );"); }
  S.shadowmap_pars_fragment = S.shadowmap_pars_fragment.replace(/#endif\s*$/, `
	#if NUM_DIR_LIGHT_SHADOWS == 3
	float csN( float k ) { return fract( 52.9829189 * fract( dot( gl_FragCoord.xy + k * 5.588238, vec2( 0.06711056, 0.00583715 ) ) ) ); }
	vec2 csV( float i, float n, float a ) { float r = sqrt( ( i + 0.5 ) / n ), t = i * 2.3999632 + a; return r * vec2( cos( t ), sin( t ) ); }
	float csOne( sampler2D m, vec3 c, float ext, float texel, float a, float taps, float look ) {
		float R = 0.55 / ( ext * 2.0 ), s = 0.0, n = 0.0;
		for ( float i = 0.0; i < look; i ++ ) { float d = unpackRGBAToDepth( textureLod( m, c.xy + csV( i, look, a ) * R, 0.0 ) ); if ( d < c.z ) { s += d; n ++; } }
		if ( n < 0.5 ) return 1.0;
		float w = ( c.z - s / n ) * ${RANGE.toFixed(1)} * 0.028 / ( ext * 2.0 ), r = clamp( w, texel * 1.1, R ), q = 0.0;
		for ( float i = 0.0; i < taps; i ++ ) q += step( c.z, unpackRGBAToDepth( textureLod( m, c.xy + csV( i, taps, a + 1.7 ) * r, 0.0 ) ) );
		return q / taps;
	}
	float cascadeShadow() {
		float Q = directionalLightShadows[ 1 ].shadowRadius, lk = floor( 6.0 * Q + 2.5 ), k = directionalLightShadows[ 0 ].shadowRadius, nz = csN( k ), a = nz * 6.2831853; vec3 c0 = vDirectionalShadowCoord[ 0 ].xyz, c1 = vDirectionalShadowCoord[ 1 ].xyz, c2 = vDirectionalShadowCoord[ 2 ].xyz;
		vec2 e0 = abs( c0.xy - 0.5 ), e1 = abs( c1.xy - 0.5 ), e2 = abs( c2.xy - 0.5 ); float f = 0.485 - nz * 0.05;
		if ( max( e0.x, e0.y ) < f ) return csOne( directionalShadowMap[ 0 ], vec3( c0.xy, c0.z + directionalLightShadows[ 0 ].shadowBias ), ${EXT[0].toFixed(1)}, 1.0 / directionalLightShadows[ 0 ].shadowMapSize.x, a, floor( 14.0 * Q + 0.5 ), lk );
		if ( max( e1.x, e1.y ) < f ) return csOne( directionalShadowMap[ 1 ], vec3( c1.xy, c1.z + directionalLightShadows[ 1 ].shadowBias ), ${EXT[1].toFixed(1)}, 1.0 / directionalLightShadows[ 1 ].shadowMapSize.x, a, floor( 9.0 * Q + 0.5 ), lk );
		if ( max( e2.x, e2.y ) < 0.495 && c2.z < 1.0 ) { float s = 0.0; for ( float i = 0.0; i < 5.0; i ++ ) s += step( c2.z + directionalLightShadows[ 2 ].shadowBias, unpackRGBAToDepth( textureLod( directionalShadowMap[ 2 ], c2.xy + csV( i, 5.0, a ) * 1.3 / directionalLightShadows[ 2 ].shadowMapSize.x, 0.0 ) ) ); return mix( s / 5.0, 1.0, smoothstep( 0.42, 0.495, max( e2.x, e2.y ) ) ); }
		return 1.0;
	}
	#endif
#endif`);
  S.lights_fragment_begin = S.lights_fragment_begin.replace("#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )", `#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 3 && defined( RE_Direct )
	DirectionalLight directionalLight = directionalLights[ 0 ]; getDirectionalLightInfo( directionalLight, directLight );
	// отвёрнутая от солнца сторона и так в тени: карты теней для неё не читаем
	if ( dot( geometryNormal, directLight.direction ) > - 0.32 ) {
		if ( receiveShadow ) directLight.color *= cascadeShadow();
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
#elif ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )`);
  // Лампы считает настоящий цикл. three.js разворачивал его на шесть копий, и они были половиной кода каждого материала: DirectX собирал их
  // минутами. Сколько ламп горит, лежит в радиусе тени третьего слоя: днём ноль, и цикл не крутится вообще
  S.lights_fragment_begin = S.lights_fragment_begin.replace("#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )", `#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct ) && ! ( defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0 )
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 3
	int lampN = min( NUM_POINT_LIGHTS, int( directionalLightShadows[ 2 ].shadowRadius + 0.5 ) );
	#else
	int lampN = pointLights[ 0 ].decay < - 5.0 ? 0 : NUM_POINT_LIGHTS;
	#endif
	for ( int li = 0; li < lampN; li ++ ) {
		getPointLightInfo( pointLights[ li ], geometryPosition, directLight );
		if ( directLight.visible ) RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
#elif ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )`);
  // Карта ночного света (nightmap.js) приезжает картинкой прожектора фар. Сами фары она не раскрашивает: это свет всех фонарей района.
  // Направление на свет берём по тому, в какую сторону карта ярче
  { const cutLine = (a) => { if (!S.lights_fragment_begin.includes(a)) console.warn("[hapuga] свет: строка шейдера изменилась"); S.lights_fragment_begin = S.lights_fragment_begin.replace(a, ""); };
    cutLine("spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );"); cutLine("directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;"); cutLine("inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );"); cutLine("spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;");
    S.lights_fragment_begin = S.lights_fragment_begin.replace("	SpotLight spotLight;", `	SpotLight spotLight;
	#if NUM_SPOT_LIGHT_MAPS > 0
	{ vec4 nq = vSpotLightCoord[ 0 ];
	if ( nq.w > 0.01 && nq.z < 14.0 && max( abs( nq.x - 0.5 ), abs( nq.y - 0.5 ) ) < 0.49 ) {
		vec3 nc = textureLod( spotLightMap[ 0 ], nq.xy, 0.0 ).rgb, nx = textureLod( spotLightMap[ 0 ], nq.xy + vec2( 0.0078, 0.0 ), 0.0 ).rgb, nz = textureLod( spotLightMap[ 0 ], nq.xy + vec2( 0.0, 0.0078 ), 0.0 ).rgb; float ng = nc.g + 0.02;
		vec3 nd = normalize( vec3( clamp( ( nx.g - nc.g ) / ng * 3.0, - 2.0, 2.0 ), 1.0, clamp( ( nz.g - nc.g ) / ng * 3.0, - 2.0, 2.0 ) ) ), nn = inverseTransformDirection( geometryNormal, viewMatrix ); float nl = 0.5 + 0.5 * dot( nn, nd );
		reflectedLight.directDiffuse += nc * nc * 4.0 * nl * nl * nq.w * ( 1.0 - smoothstep( 4.5, 13.0, nq.z ) ) * BRDF_Lambert( material.diffuseColor );
	} }
	#endif`); }
  // лампы, которые сюда не достают или выключены, не считаем
  { const i = S.lights_fragment_begin.lastIndexOf("NUM_DIR_LIGHT_SHADOWS == 3"); const RE = "\t\tRE_Direct( directLight,"; S.lights_fragment_begin = S.lights_fragment_begin.slice(0, i).split(RE).join("\t\tif ( directLight.visible ) RE_Direct( directLight,") + S.lights_fragment_begin.slice(i); }
}

// три источника с одним направлением; в шейдере светит только первый, остальные дают карты теней
export function createSun(THREE, scene, sun) {
  const L = [sun, new THREE.DirectionalLight(0xffffff, 0), new THREE.DirectionalLight(0xffffff, 0)], dir = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), c = new THREE.Vector3(), f = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0); let n = 0, size = 0, on = true;
  L.forEach((l, k) => { l.castShadow = true; Object.assign(l.shadow.camera, { left: -EXT[k], right: EXT[k], top: EXT[k], bottom: -EXT[k], near: 1, far: 1 + RANGE }); l.shadow.camera.updateProjectionMatrix(); l.shadow.bias = [-0.00022, -0.0004, -0.0009][k]; l.shadow.normalBias = [0.018, 0.045, 0.16][k]; l.shadow.autoUpdate = false; if (k) scene.add(l, l.target); });
  let qual = 1, lamps = 0;
  function setSize(s) { if (s === size) return; size = s; L.forEach((l, k) => { const q = k === 0 ? s : Math.min(s, k === 1 ? 4096 : 2048); l.shadow.mapSize.set(q, q); l.shadow.map?.dispose(); l.shadow.map = null; }); n = 0; }
  // d — направление на солнце; слой едет за камерой ровными шагами, чтобы края теней не дрожали
  function update(cam, d) {
    if (!on) return; dir.copy(d).normalize(); right.crossVectors(Y, dir).normalize(); up.crossVectors(dir, right); cam.getWorldDirection(f); f.y *= 0.3; f.normalize();
    L.forEach((l, k) => {
      l.shadow.radius = k === 1 ? qual : k === 2 ? lamps : n % 64; if (k && n % (k === 1 ? 2 : 4) !== k - 1 && n > 4) { l.shadow.needsUpdate = false; return; }
      const e = EXT[k], t = (e * 2) / l.shadow.mapSize.x; c.copy(cam.position).addScaledVector(f, e * [0.62, 0.7, 0.72][k]); const a = Math.round(c.dot(right) / t) * t, b = Math.round(c.dot(up) / t) * t, z = c.dot(dir); c.copy(right).multiplyScalar(a).addScaledVector(up, b).addScaledVector(dir, z);
      l.target.position.copy(c); l.position.copy(c).addScaledVector(dir, RANGE * 0.62); l.target.updateMatrixWorld(); l.updateMatrixWorld(); l.shadow.needsUpdate = true;
    }); n++;
  }
  // сколько проб на точку тени: 1 — все, меньше — дешевле, зерно сглаживает накопление кадров
  const setQuality = (v) => { qual = v; };
  function enable(v) { on = v; L.forEach((l, k) => { l.castShadow = v; if (k) l.visible = v; }); }
  return { L, update, setSize, setQuality, enable, set lamps(v) { lamps = v; }, get on() { return on; } };
}
