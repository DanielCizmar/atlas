// WGS84 surface in Earth-fixed coordinates, independent of Cesium's tile UVs.
czm_material czm_getMaterial(czm_materialInput surface) {
    vec3 ray = czm_inverseViewRotation * surface.positionToEyeEC;
    vec3 normal = normalize((czm_viewerPositionWC - ray) * vec3(1., 1., 1.00674));
    vec2 uv = vec2(atan(normal.y, normal.x) / czm_twoPi, asin(normal.z) / czm_pi) + 0.5;
    vec3 land = texture(dayMap, uv).rgb;
    vec3 night = texture(nightMap, uv).rgb;
    float clouds = texture(cloudMap, uv).r;

    // Fixed art direction for the cover. The explorer fades to even illumination.
    float sun = dot(normal, normalize(vec3(-0.35, 0.87, 0.22)));
    float light = mix(1., smoothstep(-0.19, 0.18, sun), cover);
    float rim = 1. - clamp(dot(normalize(ray), normal), 0., 1.);
    float water = smoothstep(0.02, 0.16, land.b - land.r);
    vec3 ocean = vec3(0.018, 0.122, 0.24) + land * vec3(0.15, 0.42, 0.68);
    vec3 day = mix(land * vec3(0.91, 0.99, 1.04), ocean, water);
    day = mix(day, vec3(0.94, 0.98, 1.), smoothstep(0.04, 0.82, clouds) * mix(0.28, 0.95, cover));
    float cities = max(0., night.r - night.b * 0.68 - 0.025);
    vec3 dark = vec3(0.006,0.017,0.038) + land * vec3(0.035,0.06,0.10)
        + vec3(0.11,0.17,0.24) * clouds + vec3(2.6,1.56,0.64) * cities;
    vec3 color = mix(dark, day * mix(1.,0.46 + 0.72 * max(sun,0.),cover), light);
    color = mix(color, vec3(0.10,0.43,0.86), pow(rim,2.7)*0.82);
    color += vec3(0.57,0.79,1.) * pow(rim,10.) * (0.28+0.72*light);
    czm_material material = czm_getDefaultMaterial(surface);
    material.diffuse = color;
    material.alpha = 1.;
    return material;
}
