# Daylight Dashboard for iOS

A privacy-first astronomical widget for [Scriptable](https://scriptable.app/).
See how much daylight you have today, where the Sun is right now, and how the
seasons are progressing — calculated on your device, without an astronomy API,
API keys, subscriptions, or a backend.

<img src="docs/screenshot.png" alt="Daylight Dashboard in iOS Today View, showing daylight duration, the solar elevation graph, sunrise and sunset, golden hours, and winter season progress" width="370">

## Features

- Daylight duration and its change compared with yesterday
- Sunrise, solar noon and sunset in the device's local time zone
- Solar elevation throughout the day, including the current position above or below the horizon
- Morning and evening golden hours
- Current season, time until the next season, and seasonal progress
- Calculated equinoxes and solstices, or optional fixed-date meteorological seasons
- Automatic Northern/Southern Hemisphere detection and basic polar day/night handling
- Automatic location detection with configurable fallback coordinates

## Installation

1. Install [Scriptable](https://scriptable.app/) on your iPhone or iPad.
2. Open [Daylight Dashboard.js](Daylight%20Dashboard.js) and copy its contents using the **Raw** view on GitHub.
3. In Scriptable, create a new script named **Daylight Dashboard**, paste the code, and run it.
4. Allow location access if you want automatic local calculations. If you decline or location is unavailable, the script uses Berlin by default.
5. The script presents a large widget preview when run inside Scriptable.
6. On your Home Screen or in Today View, add a **large Scriptable widget**. Long-press it, select **Edit Widget**, and choose **Daylight Dashboard** as the script.

Today View is the widget screen to the left of the first Home Screen page.

## Configuration

All settings are at the top of the JavaScript file. The defaults work without changes.

| Setting | Default | Description |
| --- | --- | --- |
| `autoLocation` | `true` | Retrieve the device's coordinates at kilometre-level accuracy. |
| `resolveLocationName` | `false` | Optionally reverse-geocode the coordinates into a place name. This may require internet connectivity. |
| `location` | `"Berlin"` | Display name of the fixed or fallback location. |
| `latitude` | `52.5200` | Fixed or fallback latitude in decimal degrees. |
| `longitude` | `13.4050` | Fixed or fallback longitude in decimal degrees. |
| `locale` | `"en_GB"` | Date formatting locale. Widget labels are in English. |
| `hemisphere` | `"auto"` | Derive the hemisphere from latitude, or override with `"north"` or `"south"`. |
| `seasonMode` | `"astronomical"` | Use calculated equinoxes and solstices, or choose `"meteorological"` for fixed calendar dates. |
| `showGoldenHour` | `true` | Show morning and evening golden-hour windows. |
| `showSeasonProgress` | `true` | Show the seasonal progress bar and dates. |
| `refreshMinutes` | `15` | Requested refresh interval in minutes (iOS decides actual refresh timing). |
| `debug` | `false` | Log calculation details, including coordinates, to the Scriptable console. |

### Location and privacy

By default, the header displays **Current Location** when device positioning succeeds.
A failed or denied location request uses the configured coordinates and displays
**Berlin (Fallback)** (or the chosen fallback name). Set `autoLocation: false`
to use your own fixed location without requesting location permission.

The script does not retain coordinates in a cache, transmit them to an astronomy
service, or make explicit network requests in its default configuration. Device
location services may use network-assisted positioning. Optional reverse geocoding
uses Scriptable's location service and may require connectivity. Debug mode logs
coordinates locally; leave it off unless troubleshooting.

## The mathematics

The widget uses two astronomical calculation engines.

### Solar position and daylight

The solar parameters are calculated from Julian dates using NOAA-style solar
equations: the Sun's apparent longitude, the obliquity of the ecliptic,
declination, and the equation of time. For latitude φ, declination δ, and solar
hour angle H, the solar elevation h follows:

```math
\sin h = \sin\varphi\sin\delta + \cos\varphi\cos\delta\cos H
```

Solar noon and the hour angles for sunrise and sunset are refined iteratively.
Sunrise and sunset use a conventional solar-center elevation of −0.833°,
accounting approximately for atmospheric refraction and the Sun's apparent radius.
The graph samples 145 positions across the local day. Golden hours are defined
here as the interval between −4° and +6° of solar elevation in the morning and
the corresponding reverse interval in the evening.

### Seasons

The astronomical season boundaries are computed using the equinox and solstice
polynomials and 24 periodic correction terms described in Jean Meeus,
*Astronomical Algorithms*, Chapter 27. The resulting Julian Ephemeris Day is
converted to a JavaScript date using an approximate 70-second time-scale
correction for contemporary dates.

The season is selected from consecutive boundaries, with the corresponding
season names reversed in the Southern Hemisphere. Progress is elapsed time
divided by the total interval between those boundaries. The countdown rounds the
remaining time up to a whole 24-hour day.

The optional meteorological mode instead uses the first day of March, June,
September and December.

## Notes and limitations

- Designed and initially tested as a **large** iOS widget; smaller sizes are not optimized.
- iOS controls when widgets refresh, so the solar-position marker is a snapshot, not a live animation.
- Times use your **device's time zone**, even when fixed or fallback coordinates refer to a different time zone.
- Sunrise, sunset and golden-hour times are approximations. Local terrain,
  altitude, unusual atmospheric conditions, and locations near the polar circles
  can affect accuracy. Missing threshold crossings are displayed as a dash;
  partial golden-hour windows at high latitudes are not fully modeled.
- Astronomical event times are approximate; the fixed time-scale correction is
  intended for modern dates.
- iOS appearance settings may change widget colors and background rendering.

## Ideas & Future Development

Potential improvements for upcoming versions:

- **Annual daylight curve** — Visualize daylight duration throughout the year, including the current position, equinoxes and solstices.
- **Daylight change curve** — Visualize the daily gain or loss of daylight (first derivative).
- **Daylight acceleration** — Calculate the second derivative to determine whether daylight is increasing or decreasing at an accelerating or decelerating rate.
- **Seasonal milestones** — Highlight upcoming equinoxes, solstices, and periods of maximum daylight gain or loss.
- **Astronomical notifications** — Optional local notifications for equinoxes and solstices.

Future development should preserve the project's core principles: privacy by default, on-device calculations, minimal dependencies, and no mandatory internet connection.

## References

- NOAA Global Monitoring Laboratory, [Solar Calculation Details](https://gml.noaa.gov/grad/solcalc/calcdetails.html)
- Jean Meeus, *Astronomical Algorithms*, second edition, Chapter 27: Equinoxes and Solstices.
- [Scriptable documentation](https://docs.scriptable.app/)

## License

MIT — see [LICENSE](LICENSE).

Created by [sunixzs](https://github.com/sunixzs).
