// Cesium generates this function for the globe's imagery layers and adds it after the material.
// Starting from transparent black, its alpha tells where a tile is loaded.
vec4 computeDayColor(vec4 initialColor, vec3 textureCoordinates, float nightBlend);

// Averages along the direction in which the picture is squeezed towards the horizon.
float sampleTiles(sampler2D tiles, vec2 cell, vec2 stretch) {
    return (texture(tiles, (cell - 0.375 * stretch) / tileWindow).r
        + texture(tiles, (cell - 0.125 * stretch) / tileWindow).r
        + texture(tiles, (cell + 0.125 * stretch) / tileWindow).r
        + texture(tiles, (cell + 0.375 * stretch) / tileWindow).r) * 0.25;
}

// WGS84 surface in Earth-fixed coordinates, independent of Cesium's tile UVs.
czm_material czm_getMaterial(czm_materialInput surface) {
    vec3 ray = czm_inverseViewRotation * surface.positionToEyeEC;
    vec3 view = normalize(ray);
    vec3 normal = normalize((czm_viewerPositionWC - ray) * vec3(1., 1., 1.00674));
    vec2 uv = vec2(atan(normal.y, normal.x) / czm_twoPi, asin(normal.z) / czm_pi) + 0.5;
    vec3 land = texture(dayMap, uv).rgb;
    vec3 night = texture(nightMap, uv).rgb;
    float clouds = texture(cloudMap, uv).r;

    // Streamed tiles and finer clouds near Earth, where the global maps are too coarse.
    float near = (1. - smoothstep(1.2e6, 3.5e6, czm_eyeHeight)) * (1. - cover);
    float sharp = 0.;
    float relief = 1.;
    float real = 0.;
    float lamps = 0.;
    float cities = max(0., night.r - night.b * 0.68 - 0.025);
    if (near > 0.) {
        vec4 tile = computeDayColor(vec4(0.), vec3(clamp(surface.st, 0., 1.), 0.), 0.);
        sharp = tile.a * near;
        land = mix(land, tile.rgb, sharp);
        // The cloud map has no detail of its own at this scale. Its own shapes, repeated much
        // smaller, break up the blur. They fade out before they would shimmer at the horizon.
        float fade = near * effects * (1. - smoothstep(1.0e6, 2.2e6, length(ray)));
        float wisps = texture(cloudMap, uv * 7. + 0.37).r * 0.45
            + texture(cloudMap, uv * 19. + 0.61).r * 0.35 + texture(cloudMap, uv * 47.).r * 0.2;
        clouds = clamp(clouds + (wisps - 0.35) * 1.3 * smoothstep(0.03, 0.4, clouds) * fade, 0., 1.);
        relief = mix(1., 0.82 + 0.5 * wisps, fade);
        if (hasTiles) {
            vec2 cell = vec2(uv.x * 360., (1. - uv.y) * 180.) / tileSpan;
            vec2 across = dFdx(cell);
            vec2 down = dFdy(cell);
            vec2 stretch = dot(across, across) > dot(down, down) ? across : down;
            stretch *= min(1., 0.06 / max(length(stretch), 1e-6));
            // The textures repeat, so stay within one window around the station.
            float columns = 360. / tileSpan;
            vec2 away = cell - tileCentre;
            away.x = mod(away.x + columns * 0.5, columns) - columns * 0.5;
            vec2 inside = step(abs(away), tileWindow * 0.5);
            vec2 ready = texture(tileMask, (cell + 0.5) / tileWindow).rg * inside.x * inside.y * near;
            float cloud = sampleTiles(cloudTiles, cell, stretch);
            // Zero marks places without a picture, such as the polar night.
            real = ready.r * smoothstep(0., 0.004, cloud);
            clouds = mix(clouds, cloud, real);
            lamps = ready.g;
            cities = mix(cities, pow(sampleTiles(lightTiles, cell, stretch), 2.8) * 1.1, lamps)
                * (1. - 0.7 * clouds * real);
        }
    }

    clouds *= 1. - 0.75 * clearing * near;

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
    float water = hasWater ? mix(estimate, texture(waterMap, uv).r, (1. - cover) * (1. - sharp)) : estimate;
    // Effects that only the explorer uses, scaled by the quality setting.
    float explorer = (1. - cover) * effects;
    vec3 ocean = vec3(0.018, 0.122, 0.24) + land * vec3(0.15, 0.42, 0.68);
    // Seen from low orbit, the open sea is darker and less saturated than on the whole globe.
    ocean = mix(ocean, ocean * vec3(0.75, 0.62, 0.55), sharp);
    vec3 day = mix(land * vec3(0.91, 0.99, 1.04), ocean, water);
    float veil = smoothstep(mix(0.04, 0.16, near), mix(0.82, 1.05, near), clouds)
        * mix(mix(0.28, 0.75, near), 0.95, cover);
    day = mix(day, vec3(0.94, 0.98, 1.) * mix(relief, 1., real), mix(veil, clouds * 0.94, real));
    vec3 dark = vec3(0.006,0.017,0.038) + land * vec3(0.035,0.06,0.10)
        + vec3(0.11,0.17,0.24) * clouds * mix(1., 0.32, real)
        // Bright city centres turn from amber to white.
        + mix(vec3(2.6,1.56,0.64), vec3(1.5,1.3,0.95), lamps * smoothstep(0.25, 1., cities)) * cities;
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
