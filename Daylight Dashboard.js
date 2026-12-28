/**
 * Daylight Dashboard v0.3
 *
 * Location-aware astronomical dashboard for Scriptable.
 * Solar calculations based on NOAA equations.
 * Equinoxes and solstices based on Jean Meeus,
 * Astronomical Algorithms, Chapter 27.
 *
 * No external astronomy services required.
 *
 * @author  sunixzs
 * @license MIT
 * @see     https://github.com/sunixzs/ios-scriptable-daylight-dashboard
 *
 * Copyright (c) 2026 M
 */

// MARK: - Configuration

const settings = {
  // Location services
  autoLocation: true,
  resolveLocationName: false,

  // Fixed / fallback location
  location: "Berlin",
  latitude: 52.5200,
  longitude: 13.4050,

  // Presentation
  locale: "en_GB",
  hemisphere: "auto", // auto, north, south
  seasonMode: "astronomical", // astronomical, meteorological

  showGoldenHour: true,
  showSeasonProgress: true,
  refreshMinutes: 15,
  debug: false
};

// MARK: - Colors

const C = {
  bg: "#101720",
  text: "#F4F4F5",
  muted: "#91A0B3",
  gold: "#FFCA70",
  green: "#9BD5A8",
  line: "#293442",
  winter: "#91B6DC",
  spring: "#9BD5A8",
  summer: "#FFCA70",
  autumn: "#D99B68"
};

// MARK: - Location services

async function resolveLocation() {
  const fallback = {
    name: settings.location,
    latitude: settings.latitude,
    longitude: settings.longitude,
    source: "fixed"
  };

  if (!settings.autoLocation) {
    return fallback;
  }

  let position;

  try {
    Location.setAccuracyToKilometer();
    position = await Location.current();

    if (
      !Number.isFinite(position.latitude) ||
      !Number.isFinite(position.longitude) ||
      Math.abs(position.latitude) > 90 ||
      Math.abs(position.longitude) > 180
    ) {
      throw new Error("Invalid coordinates");
    }

  } catch (error) {
    if (settings.debug) {
      console.warn(`Location unavailable: ${error}`);
    }

    return {
      ...fallback,
      name: `${fallback.name} (Fallback)`,
      source: "fallback"
    };
  }

  const result = {
    name: "Current Location",
    latitude: position.latitude,
    longitude: position.longitude,
    source: "automatic"
  };

  // Optional reverse geocoding.
  // May require an internet connection.
  if (settings.resolveLocationName) {
    try {
      const places = await Location.reverseGeocode(
        result.latitude,
        result.longitude,
        settings.locale
      );

      const place = places?.[0];

      if (place) {
        result.name =
          place.locality ||
          place.subLocality ||
          place.administrativeArea ||
          place.country ||
          result.name;
      }

    } catch (error) {
      if (settings.debug) {
        console.warn(`Geocoding unavailable: ${error}`);
      }
    }
  }

  return result;
}

const location = await resolveLocation();

// MARK: - Constants

const now = new Date();
const DAY = 86400000;
const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;

const sin = x => Math.sin(x * RAD);
const cos = x => Math.cos(x * RAD);

const clamp = (x, a, b) =>
  Math.max(a, Math.min(b, x));

const north = settings.hemisphere === "auto"
  ? location.latitude >= 0
  : settings.hemisphere === "north";

// MARK: - Solar astronomy

function solarParameters(date) {
  const jd = date.getTime() / DAY + 2440587.5;
  const T = (jd - 2451545) / 36525;

  const L = (
    280.46646 +
    T * (36000.76983 + T * 0.0003032)
  ) % 360;

  const M =
    357.52911 +
    T * (35999.05029 - 0.0001537 * T);

  const e =
    0.016708634 -
    T * (0.000042037 + 0.0000001267 * T);

  const center =
    sin(M) *
      (1.914602 - T * (0.004817 + 0.000014 * T)) +
    sin(2 * M) *
      (0.019993 - 0.000101 * T) +
    sin(3 * M) * 0.000289;

  const omega = 125.04 - 1934.136 * T;

  const lambda =
    L + center - 0.00569 - 0.00478 * sin(omega);

  const obliquity =
    23 + (
      26 + (
        21.448 -
        T * (46.815 + T * (0.00059 - T * 0.001813))
      ) / 60
    ) / 60 + 0.00256 * cos(omega);

  const declination =
    Math.asin(sin(obliquity) * sin(lambda)) * DEG;

  const y = Math.pow(
    Math.tan(obliquity * RAD / 2), 2
  );

  const equation = 4 * DEG * (
    y * sin(2 * L) -
    2 * e * sin(M) +
    4 * e * y * sin(M) * cos(2 * L) -
    0.5 * y * y * sin(4 * L) -
    1.25 * e * e * sin(2 * M)
  );

  return { declination, equation };
}

function solarElevation(date) {
  const p = solarParameters(date);

  const utcMinutes =
    date.getUTCHours() * 60 +
    date.getUTCMinutes() +
    date.getUTCSeconds() / 60;

  const solarTime = (
    utcMinutes +
    p.equation +
    4 * location.longitude + 1440
  ) % 1440;

  const hourAngle = solarTime / 4 - 180;

  const elevation =
    sin(location.latitude) * sin(p.declination) +
    cos(location.latitude) *
    cos(p.declination) * cos(hourAngle);

  return Math.asin(clamp(elevation, -1, 1)) * DEG;
}

function solarEvents(date, altitude = -0.833) {
  const midnight = Date.UTC(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  );

  const at = minutes =>
    new Date(midnight + minutes * 60000);

  let noon = 720 - 4 * location.longitude;

  // Refine solar noon.
  for (let i = 0; i < 3; i++) {
    noon = 720 - 4 * location.longitude -
      solarParameters(at(noon)).equation;
  }

  function hourAngle(declination) {
    return (
      sin(altitude) -
      sin(location.latitude) * sin(declination)
    ) / (
      cos(location.latitude) * cos(declination)
    );
  }

  const h = hourAngle(
    solarParameters(at(noon)).declination
  );

  // Polar day and polar night.
  if (h < -1 || h > 1) {
    return {
      sunrise: null,
      sunset: null,
      noon: at(noon),
      duration: h < -1 ? 1440 : 0
    };
  }

  function refine(sign) {
    let minutes = noon +
      sign * 4 * Math.acos(h) * DEG;

    for (let i = 0; i < 3; i++) {
      const p = solarParameters(at(minutes));

      const angle = Math.acos(
        clamp(hourAngle(p.declination), -1, 1)
      ) * DEG;

      minutes =
        720 -
        4 * location.longitude -
        p.equation +
        sign * 4 * angle;
    }

    return at(minutes);
  }

  const sunrise = refine(-1);
  const sunset = refine(1);

  return {
    sunrise,
    sunset,
    noon: at(noon),
    duration: (sunset - sunrise) / 60000
  };
}

// MARK: - Equinoxes and solstices

// Meeus periodic terms:
// amplitude, phase, frequency.

const periodicTerms = [
  [485, 324.96, 1934.136],
  [203, 337.23, 32964.467],
  [199, 342.08, 20.186],
  [182, 27.85, 445267.112],
  [156, 73.14, 45036.886],
  [136, 171.52, 22518.443],
  [77, 222.54, 65928.934],
  [74, 296.72, 3034.906],
  [70, 243.58, 9037.513],
  [58, 119.81, 33718.147],
  [52, 297.17, 150.678],
  [50, 21.02, 2281.226],
  [45, 247.54, 29929.562],
  [44, 325.15, 31555.956],
  [29, 60.93, 4443.417],
  [18, 155.12, 67555.328],
  [17, 288.79, 4562.452],
  [16, 198.04, 62894.029],
  [14, 199.76, 31436.921],
  [12, 95.39, 14577.848],
  [12, 287.11, 31931.756],
  [12, 320.81, 34777.259],
  [9, 227.73, 1222.114],
  [8, 15.45, 16859.074]
];

// Polynomial coefficients for years 1000–3000.
// March, June, September, December.

const seasonCoefficients = [
  [
    2451623.80984, 365242.37404,
    0.05169, -0.00411, -0.00057
  ],
  [
    2451716.56767, 365241.62603,
    0.00325, 0.00888, -0.00030
  ],
  [
    2451810.21715, 365242.01767,
    -0.11575, 0.00337, 0.00078
  ],
  [
    2451900.05952, 365242.74049,
    -0.06223, -0.00823, 0.00032
  ]
];

function astronomicalEvent(year, index) {
  const Y = (year - 2000) / 1000;
  const c = seasonCoefficients[index];

  // Initial Julian Ephemeris Day.
  const JDE0 =
    c[0] +
    c[1] * Y +
    c[2] * Y ** 2 +
    c[3] * Y ** 3 +
    c[4] * Y ** 4;

  const T = (JDE0 - 2451545) / 36525;
  const W = 35999.373 * T - 2.47;

  const correction =
    1 + 0.0334 * cos(W) +
    0.0007 * cos(2 * W);

  // Sum the 24 periodic corrections.
  const S = periodicTerms.reduce(
    (sum, [A, B, F]) =>
      sum + A * cos(B + F * T),
    0
  );

  const JDE = JDE0 +
    0.00001 * S / correction;

  // Approximate TT-to-UTC correction
  // for contemporary dates.
  const deltaT = 70;

  return new Date(
    (JDE - 2440587.5) * DAY -
    deltaT * 1000
  );
}

function seasonEvents(year) {
  const names = north
    ? ["Spring", "Summer", "Autumn", "Winter"]
    : ["Autumn", "Winter", "Spring", "Summer"];

  const types = [
    "Equinox", "Solstice",
    "Equinox", "Solstice"
  ];

  return names.map((name, i) => ({
    name,

    type: settings.seasonMode === "meteorological"
      ? "Meteorological"
      : types[i],

    date: settings.seasonMode === "meteorological"
      ? new Date(year, 2 + i * 3, 1)
      : astronomicalEvent(year, i)
  }));
}

function currentSeason(date) {
  const year = date.getFullYear();

  const events = [
    ...seasonEvents(year - 1),
    ...seasonEvents(year),
    ...seasonEvents(year + 1)
  ].sort((a, b) => a.date - b.date);

  const nextIndex = events.findIndex(
    event => event.date > date
  );

  const current = events[nextIndex - 1];
  const next = events[nextIndex];

  return {
    current,
    next,

    progress: clamp(
      (date - current.date) /
      (next.date - current.date),
      0, 1
    ),

    remaining: Math.ceil(
      (next.date - date) / DAY
    )
  };
}

// MARK: - Calculate today's data

const yesterday = new Date(now);
yesterday.setDate(yesterday.getDate() - 1);

const today = solarEvents(now);
const previous = solarEvents(yesterday);

// Golden hour: solar elevation -4° to +6°.
const goldenLow = solarEvents(now, -4);
const goldenHigh = solarEvents(now, 6);

const difference =
  today.duration - previous.duration;

const elevation = solarElevation(now);
const season = currentSeason(now);

// MARK: - Formatting

function format(date, pattern) {
  if (!date) return "—";

  const f = new DateFormatter();
  f.locale = settings.locale;
  f.dateFormat = pattern;

  return f.string(date);
}

const time = date => format(date, "HH:mm");

function duration(minutes) {
  const m = Math.round(minutes);
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

function delta(minutes) {
  const s = Math.round(Math.abs(minutes) * 60);
  const sign = minutes >= 0 ? "+" : "−";

  return `${sign}${Math.floor(s / 60)}m ` +
    `${String(s % 60).padStart(2, "0")}s`;
}

function timeRange(a, b) {
  return a && b
    ? `${time(a)} – ${time(b)}`
    : "—";
}

// MARK: - Solar elevation graphic

function drawSolarCurve() {
  const W = 640;
  const H = 200;

  const ctx = new DrawContext();
  ctx.size = new Size(W, H);
  ctx.opaque = false;
  ctx.respectScreenScale = true;

  const start = new Date(now);
  start.setHours(0, 0, 0, 0);

  const end = new Date(start);
  end.setDate(end.getDate() + 1);

  const span = end - start;
  const samples = [];

  for (let i = 0; i <= 144; i++) {
    const date = new Date(
      start.getTime() + span * i / 144
    );

    samples.push({
      date,
      elevation: solarElevation(date)
    });
  }

  const maxElevation = Math.max(
    10,
    ...samples.map(p => p.elevation)
  );

  const minElevation = Math.min(
    -12,
    ...samples.map(p => p.elevation)
  );

  const top = 18;
  const bottom = 175;

  function x(date) {
    return 20 + 600 *
      (date - start) / span;
  }

  function y(angle) {
    return top + (bottom - top) *
      (maxElevation - angle) /
      (maxElevation - minElevation);
  }

  const horizon = y(0);

  function line(a, b, color, width = 1) {
    const path = new Path();
    path.move(a);
    path.addLine(b);

    ctx.addPath(path);
    ctx.setStrokeColor(color);
    ctx.setLineWidth(width);
    ctx.strokePath();
  }

  // Elevation grid.
  for (let angle = -90; angle <= 90; angle += 15) {
    if (
      angle < minElevation ||
      angle > maxElevation
    ) continue;

    line(
      new Point(20, y(angle)),
      new Point(620, y(angle)),
      new Color(C.line, 0.55)
    );
  }

  // Horizon.
  line(
    new Point(20, horizon),
    new Point(620, horizon),
    new Color(C.muted, 0.65),
    2
  );

  // Fill the area above the horizon.
  const area = new Path();
  area.move(new Point(20, horizon));

  for (const p of samples) {
    area.addLine(new Point(
      x(p.date),
      Math.min(horizon, y(p.elevation))
    ));
  }

  area.addLine(new Point(620, horizon));
  area.closeSubpath();

  ctx.addPath(area);
  ctx.setFillColor(new Color(C.gold, 0.12));
  ctx.fillPath();

  // Solar curve.
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1];
    const b = samples[i];

    line(
      new Point(x(a.date), y(a.elevation)),
      new Point(x(b.date), y(b.elevation)),
      new Color(
        b.elevation >= -0.833
          ? C.gold
          : C.muted,
        b.elevation >= -0.833 ? 0.9 : 0.4
      ),
      3
    );
  }

  // Current solar position.
  const px = x(now);
  const py = y(elevation);

  const activeColor =
    elevation >= -0.833 ? C.gold : C.muted;

  line(
    new Point(px, top),
    new Point(px, bottom),
    new Color(activeColor, 0.22)
  );

  // Glow.
  for (let i = 5; i >= 1; i--) {
    const r = 9 + i * 4;

    ctx.setFillColor(
      new Color(activeColor, 0.04)
    );

    ctx.fillEllipse(
      new Rect(px - r, py - r, r * 2, r * 2)
    );
  }

  ctx.setFillColor(new Color(activeColor));

  ctx.fillEllipse(
    new Rect(px - 9, py - 9, 18, 18)
  );

  // Time axis.
  // Local clock hours, including DST changes.
  ctx.setFont(Font.systemFont(15));
  ctx.setTextColor(new Color(C.muted));

  for (const hour of [0, 6, 12, 18, 24]) {
    const tick = new Date(start);
    tick.setHours(hour, 0, 0, 0);

    const label = String(hour).padStart(2, "0");

    ctx.drawText(
      label,
      new Point(clamp(x(tick) - 9, 0, 610), 181)
    );
  }

  return ctx.getImage();
}

// MARK: - Widget helpers

function text(parent, value, size, color, bold = false) {
  const t = parent.addText(String(value));

  t.font = bold
    ? Font.semiboldSystemFont(size)
    : Font.systemFont(size);

  t.textColor = new Color(color);
  t.lineLimit = 1;
  t.minimumScaleFactor = 0.65;

  return t;
}

function metric(parent, label, value, align = "left") {
  const stack = parent.addStack();
  stack.layoutVertically();

  const a = text(stack, value, 14, C.text, true);
  stack.addSpacer(2);
  const b = text(stack, label, 9, C.muted);

  if (align === "center") {
    a.centerAlignText();
    b.centerAlignText();
  }

  if (align === "right") {
    a.rightAlignText();
    b.rightAlignText();
  }
}

function separator(parent) {
  const line = parent.addStack();
  line.size = new Size(0, 1);
  line.backgroundColor = new Color(C.line);
}

function progressImage(progress, color) {
  const ctx = new DrawContext();
  ctx.size = new Size(600, 10);
  ctx.opaque = false;

  ctx.setFillColor(new Color(C.line));
  ctx.fillRect(new Rect(0, 0, 600, 10));

  ctx.setFillColor(new Color(color));

  ctx.fillRect(
    new Rect(0, 0, 600 * progress, 10)
  );

  return ctx.getImage();
}

const seasonColor =
  C[season.current.name.toLowerCase()];

const seasonIcons = {
  Winter: "snowflake",
  Spring: "leaf",
  Summer: "sun.max",
  Autumn: "leaf.fill"
};

const locationIcons = {
  automatic: "location.fill",
  fixed: "mappin",
  fallback: "location.slash"
};

// MARK: - Widget layout

const widget = new ListWidget();

widget.backgroundColor = new Color(C.bg);
widget.setPadding(15, 16, 15, 16);

widget.refreshAfterDate = new Date(
  Date.now() + settings.refreshMinutes * 60000
);

// Header
const header = widget.addStack();
header.centerAlignContent();

const locationSymbol = SFSymbol.named(
  locationIcons[location.source]
);

const locationIcon = header.addImage(
  locationSymbol.image
);

locationIcon.imageSize = new Size(10, 10);
locationIcon.tintColor = new Color(C.muted);

header.addSpacer(5);

text(
  header,
  `DAYLIGHT · ${location.name.toUpperCase()}`,
  10, C.muted, true
);

header.addSpacer();

const symbol = SFSymbol.named(
  elevation >= -0.833 ? "sun.max" : "moon.stars"
);

const icon = header.addImage(symbol.image);
icon.imageSize = new Size(18, 18);
icon.tintColor = new Color(C.gold);

widget.addSpacer(6);

// Main daylight metric
const overview = widget.addStack();
overview.centerAlignContent();

const left = overview.addStack();
left.layoutVertically();

text(
  left,
  duration(today.duration),
  32, C.text, true
);

text(
  left,
  `${delta(difference)} daylight`,
  12,
  difference >= 0 ? C.green : C.gold
);

overview.addSpacer();

const right = overview.addStack();
right.layoutVertically();

text(
  right,
  format(now, "EEE, dd MMM").toUpperCase(),
  10, C.muted
).rightAlignText();

text(
  right,
  `${elevation.toFixed(1)}°`,
  19, C.gold, true
).rightAlignText();

text(
  right,
  "SOLAR ELEVATION",
  8, C.muted
).rightAlignText();

widget.addSpacer(4);

// Solar elevation curve
const graph = widget.addImage(drawSolarCurve());
graph.imageSize = new Size(280, 88);
graph.centerAlignImage();

widget.addSpacer(3);

// Sunrise, noon, sunset
const times = widget.addStack();

metric(times, "SUNRISE", time(today.sunrise));
times.addSpacer();

metric(times, "SOLAR NOON", time(today.noon), "center");
times.addSpacer();

metric(times, "SUNSET", time(today.sunset), "right");

// Golden hours
if (settings.showGoldenHour) {
  widget.addSpacer(8);

  const golden = widget.addStack();

  metric(
    golden,
    "MORNING GOLDEN HOUR",
    timeRange(goldenLow.sunrise, goldenHigh.sunrise)
  );

  golden.addSpacer();

  metric(
    golden,
    "EVENING GOLDEN HOUR",
    timeRange(goldenHigh.sunset, goldenLow.sunset),
    "right"
  );
}

widget.addSpacer(10);
separator(widget);
widget.addSpacer(10);

// Seasonal information
const seasonal = widget.addStack();
seasonal.centerAlignContent();

const seasonSymbol = SFSymbol.named(
  seasonIcons[season.current.name]
);

const seasonIcon = seasonal.addImage(
  seasonSymbol.image
);

seasonIcon.imageSize = new Size(25, 25);
seasonIcon.tintColor = new Color(seasonColor);

seasonal.addSpacer(8);

const current = seasonal.addStack();
current.layoutVertically();

text(current, "CURRENT SEASON", 9, C.muted);

text(
  current,
  season.current.name,
  18, seasonColor, true
);

seasonal.addSpacer();

const next = seasonal.addStack();
next.layoutVertically();

text(
  next,
  `UNTIL ${season.next.name.toUpperCase()}`,
  9, C.muted
).rightAlignText();

text(
  next,
  `${season.remaining} days`,
  18, C.text, true
).rightAlignText();

// Seasonal progress
if (settings.showSeasonProgress) {
  widget.addSpacer(7);

  const bar = widget.addImage(
    progressImage(season.progress, seasonColor)
  );

  bar.imageSize = new Size(280, 5);
  bar.centerAlignImage();

  widget.addSpacer(4);

  const labels = widget.addStack();

  text(
    labels,
    format(season.current.date, "dd MMM"),
    9, C.muted
  );

  labels.addSpacer();

  text(
    labels,
    `${Math.round(season.progress * 100)}%`,
    9, seasonColor
  );

  labels.addSpacer();

  text(
    labels,
    format(season.next.date, "dd MMM"),
    9, C.muted
  );
}

widget.addSpacer();

// Footer
let message;
let footerColor = C.muted;

if (today.duration >= 1440) {
  message = "☀ Polar day · 24 hours of daylight.";
} else if (today.duration <= 0) {
  message = "☾ Polar night · No sunrise today.";
} else if (Math.abs(difference) < 0.5 / 60) {
  message = "→ Daylight duration is nearly unchanged.";
} else if (difference > 0) {
  message = "↗ The days are getting longer.";
  footerColor = C.green;
} else {
  message = "↘ The days are getting shorter.";
}

text(widget, message, 10, footerColor);

// MARK: - Debug output

if (settings.debug) {
  console.log(JSON.stringify({
    version: "0.3",
    location,
    hemisphere: north ? "north" : "south",
    solar: today,
    elevation,
    differenceMinutes: difference,
    season,
    annualEvents: seasonEvents(now.getFullYear())
  }, null, 2));
}

// MARK: - Output

if (config.runsInWidget) {
  Script.setWidget(widget);
} else {
  await widget.presentLarge();
}

Script.complete();
