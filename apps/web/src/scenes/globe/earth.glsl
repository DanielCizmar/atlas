// WGS84 surface in Earth-fixed coordinates, independent of Cesium's tile UVs.
czm_material czm_getMaterial(czm_materialInput surface) {
    vec3 ray = czm_inverseViewRotation * surface.positionToEyeEC;
    vec3 view = normalize(ray);
    vec3 normal = normalize((czm_viewerPositionWC - ray) * vec3(1., 1., 1.00674));
    vec2 uv = vec2(atan(normal.y, normal.x) / czm_twoPi, asin(normal.z) / czm_pi) + 0.5;
    vec3 land = texture(dayMap, uv).rgb;
    vec3 night = texture(nightMap, uv).rgb;
    float clouds = texture(cloudMap, uv).r;
    float cities = max(0., night.r - night.b * 0.68 - 0.025);

    // Regional detail spans 33.75 W to 56.25 E and the equator to 78.75 N.
    // Fade at the geographic edges and as the camera leaves the menu.
    if (hasDetail && cover > 0.) {
        vec2 local = (uv - vec2(0.40625, 0.5)) / vec2(0.25, 0.4375);
        vec2 edge = min(local, 1. - local);
        float weight = smoothstep(0., 0.055, min(edge.x, edge.y)) * cover;
        if (weight > 0.) {
            land = mix(land, texture(detailLand, local).rgb, weight);
            vec2 maskUV = local * vec2(1., 0.5);
            cities = mix(cities, texture(detailMasks, maskUV + vec2(0., 0.5)).r * 0.82, weight);
            clouds = mix(clouds, texture(detailMasks, maskUV).r, weight);
        }
    }

    // Sine of the Sun's elevation above the local horizon. The direction blends from the
    // menu's art direction to the real Sun as the camera enters the explorer.
    float sun = dot(normal, sunDirection);
    // Day fades to night between about +6 and -6 degrees, through civil twilight.
    // The menu keeps its wider, softer art-directed terminator.
    float light = smoothstep(mix(-0.1, -0.19, cover), mix(0.1, 0.18, cover), sun);
    float rim = 1. - clamp(dot(view, normal), 0., 1.);
    // Natural Earth coastlines and lakes in the explorer. The menu keeps its colour estimate.
    float estimate = smoothstep(0.02, 0.16, land.b - land.r);
    float water = hasWater ? mix(estimate, texture(waterMap, uv).r, 1. - cover) : estimate;
    // Effects that only the explorer uses, scaled by the quality setting.
    float explorer = (1. - cover) * effects;
    vec3 ocean = vec3(0.018, 0.122, 0.24) + land * vec3(0.15, 0.42, 0.68);
    vec3 day = mix(land * vec3(0.91, 0.99, 1.04), ocean, water);
    day = mix(day, vec3(0.94, 0.98, 1.), smoothstep(0.04, 0.82, clouds) * mix(0.28, 0.95, cover));
    vec3 dark = vec3(0.006,0.017,0.038) + land * vec3(0.035,0.06,0.10)
        + vec3(0.11,0.17,0.24) * clouds + vec3(2.6,1.56,0.64) * cities;
    vec3 color = mix(dark, day * (0.46 + 0.72 * max(sun, 0.)), light);
    // Warm light scattered along the terminator, strongest just after sunset.
    float twilight = exp(-pow((sun + 0.03) / 0.07, 2.));
    color += vec3(0.30, 0.12, 0.04) * twilight * mix(0.35, 0.2, water) * (1. - cover);

    // Sun glint on open water: a tight core inside a broad sheen, dimmed by cloud cover.
    float facing = max(dot(normal, normalize(sunDirection + view)), 0.);
    float glint = pow(facing, 220.) * 0.5 + pow(facing, 24.) * 0.1;
    float open = water * (1. - smoothstep(0.1, 0.7, clouds)) * smoothstep(0., 0.06, sun);
    color += vec3(1., 0.88, 0.7) * glint * open * explorer;
    // Sky reflected by the sea at grazing angles.
    float fresnel = pow(1. - max(dot(normal, view), 0.), 5.);
    color = mix(color, vec3(0.34, 0.56, 0.86) * light, fresnel * open * 0.35 * explorer);

    // Atmosphere: bright over the day side, faint over the night side, warm at the terminator.
    float dayside = smoothstep(-0.3, 0.25, sun);
    float haze = pow(rim, 2.7) * 0.82 * mix(1., mix(0.35, 1., dayside), explorer);
    color = mix(color, vec3(0.10, 0.43, 0.86), haze);
    color += vec3(0.57, 0.79, 1.) * pow(rim, 10.) * (0.28 + 0.72 * light);
    color += vec3(1., 0.46, 0.16) * pow(rim, 4.) * exp(-pow(sun / 0.12, 2.)) * 0.3 * explorer;
    czm_material material = czm_getDefaultMaterial(surface);
    material.diffuse = color;
    material.alpha = 1.;
    return material;
}
