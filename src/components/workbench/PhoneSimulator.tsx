import { useEffect, useState, type ReactNode } from "react";

export type PhoneModelId = "iphone-15-pro" | "iphone-15-pro-max" | "pixel-8" | "galaxy-s24";
export type PhoneAppearance = "light" | "dark";

export interface PhoneModel {
  id: PhoneModelId;
  label: string;
  os: "ios" | "android";
  /** Logical screen size in CSS pixels, portrait. */
  width: number;
  height: number;
  /** Screen corner radius and the thickness of the frame around it. */
  radius: number;
  bezel: number;
  statusBar: number;
  homeBar: number;
}

export const PHONE_MODELS: readonly PhoneModel[] = [
  { id: "iphone-15-pro", label: "iPhone 15 Pro", os: "ios", width: 393, height: 852, radius: 52, bezel: 11, statusBar: 54, homeBar: 30 },
  { id: "iphone-15-pro-max", label: "iPhone 15 Pro Max", os: "ios", width: 430, height: 932, radius: 56, bezel: 11, statusBar: 56, homeBar: 30 },
  { id: "pixel-8", label: "Pixel 8", os: "android", width: 412, height: 915, radius: 40, bezel: 10, statusBar: 40, homeBar: 24 },
  { id: "galaxy-s24", label: "Galaxy S24", os: "android", width: 360, height: 780, radius: 34, bezel: 9, statusBar: 36, homeBar: 22 },
];

export function getPhoneModel(id: PhoneModelId): PhoneModel {
  return PHONE_MODELS.find((model) => model.id === id) ?? PHONE_MODELS[0]!;
}

/** Room the side buttons need outside the frame, so callers can fit the whole device. */
export const PHONE_BUTTON_OVERHANG = 4;

/** Outer size of the device, buttons included, for the given model and orientation. */
export function phoneOuterSize(model: PhoneModel, landscape: boolean) {
  const width = model.width + model.bezel * 2 + PHONE_BUTTON_OVERHANG * 2;
  const height = model.height + model.bezel * 2 + PHONE_BUTTON_OVERHANG * 2;
  return landscape ? { width: height, height: width } : { width, height };
}

function useClock() {
  // Empty until the browser mounts, so server and client markup match.
  const [time, setTime] = useState("");
  useEffect(() => {
    const tick = () =>
      setTime(new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit", hour12: false }));
    tick();
    const timer = setInterval(tick, 15_000);
    return () => clearInterval(timer);
  }, []);
  return time;
}

function StatusIcons({ os }: { os: PhoneModel["os"] }) {
  return (
    <span className="flex items-center gap-[5px]" aria-hidden>
      {/* Signal */}
      <svg width="17" height="11" viewBox="0 0 17 11" fill="currentColor">
        <rect x="0" y="7" width="3" height="4" rx="0.8" />
        <rect x="4.6" y="5" width="3" height="6" rx="0.8" />
        <rect x="9.2" y="2.6" width="3" height="8.4" rx="0.8" />
        <rect x="13.8" y="0" width="3" height="11" rx="0.8" />
      </svg>
      {/* Wi-Fi */}
      <svg width="16" height="11" viewBox="0 0 16 11.5" fill="currentColor">
        <path d="M8 2.3c2.2 0 4.2.9 5.7 2.3.1.1.3.1.4 0l1-1c.1-.1.1-.3 0-.4A10.3 10.3 0 0 0 8 .3C5.3.3 2.8 1.4.9 3.2c-.1.1-.1.3 0 .4l1 1c.1.1.3.1.4 0A8.2 8.2 0 0 1 8 2.3Z" />
        <path d="M8 5.7c1.2 0 2.3.5 3.2 1.2.1.1.3.1.4 0l1-1c.1-.1.1-.3 0-.4a6.7 6.7 0 0 0-9.2 0c-.1.1-.1.3 0 .4l1 1c.1.1.3.1.4 0 .9-.8 2-1.2 3.2-1.2Z" />
        <path d="M10.3 8.5c.1-.1.1-.3 0-.4a3.4 3.4 0 0 0-4.6 0c-.1.1-.1.3 0 .4L7.8 10.7c.1.1.3.1.4 0l2.1-2.2Z" />
      </svg>
      {/* Battery */}
      {os === "ios" ? (
        <svg width="26" height="12" viewBox="0 0 27 13" fill="none">
          <rect x="0.5" y="0.5" width="22.5" height="12" rx="3.8" stroke="currentColor" opacity="0.4" />
          <rect x="2" y="2" width="19.5" height="9" rx="2.5" fill="currentColor" />
          <path d="M24.5 4.5v4c.9-.3 1.5-1.1 1.5-2s-.6-1.7-1.5-2Z" fill="currentColor" opacity="0.45" />
        </svg>
      ) : (
        <svg width="10" height="15" viewBox="0 0 10 15" fill="currentColor">
          <rect x="3" y="0" width="4" height="2" rx="0.6" opacity="0.5" />
          <rect x="0" y="1.5" width="10" height="13.5" rx="2" />
        </svg>
      )}
    </span>
  );
}

/**
 * A realistic phone: metal frame, hardware buttons, camera cut-out, live status bar and
 * home indicator. The app (children) fills the safe area between the status bar and the
 * home indicator. The power button turns the screen off and on.
 */
export function PhoneSimulator({
  model,
  landscape = false,
  appearance = "light",
  children,
}: {
  model: PhoneModel;
  landscape?: boolean;
  appearance?: PhoneAppearance;
  children: ReactNode;
}) {
  const time = useClock();
  const [asleep, setAsleep] = useState(false);
  const ios = model.os === "ios";
  const screenW = landscape ? model.height : model.width;
  const screenH = landscape ? model.width : model.height;
  const frameW = screenW + model.bezel * 2;
  const frameH = screenH + model.bezel * 2;
  // Landscape hides the status bar, as phones do for full-screen content.
  const statusBar = landscape ? 0 : model.statusBar;
  const sideInset = landscape && ios ? 48 : 0;

  return (
    <div
      className="sim-device"
      data-os={model.os}
      data-landscape={landscape}
      data-appearance={appearance}
      style={{
        width: frameW,
        height: frameH,
        margin: PHONE_BUTTON_OVERHANG,
        borderRadius: model.radius + model.bezel,
      }}
    >
      {/* Hardware buttons */}
      {ios && <span aria-hidden className="sim-button sim-button-action" />}
      <span aria-hidden className="sim-button sim-button-volume-up" />
      <span aria-hidden className="sim-button sim-button-volume-down" />
      <button
        type="button"
        className="sim-button sim-button-power"
        aria-label={asleep ? "Wake the phone" : "Lock the phone"}
        title={asleep ? "Wake" : "Lock"}
        aria-pressed={asleep}
        onClick={() => setAsleep((value) => !value)}
      />

      <div
        className="sim-screen"
        style={{ inset: model.bezel, borderRadius: model.radius }}
      >
        {statusBar > 0 && (
          <div className="sim-status" style={{ height: statusBar }} dir="ltr">
            <span className="sim-time">{time}</span>
            <StatusIcons os={model.os} />
          </div>
        )}

        <div
          className="sim-app"
          style={{ top: statusBar, bottom: model.homeBar, left: sideInset, right: sideInset }}
        >
          {children}
        </div>

        <div className="sim-home" style={{ height: model.homeBar }} aria-hidden>
          <span className="sim-home-pill" />
        </div>

        {/* Camera cut-out sits above the app, as on the real device. */}
        <span aria-hidden className={ios ? "sim-island" : "sim-punch"}>
          <span className="sim-lens" />
        </span>

        {asleep && (
          <button
            type="button"
            className="sim-sleep"
            aria-label="Wake the phone"
            onClick={() => setAsleep(false)}
          >
            <span className="sim-sleep-time">{time}</span>
            <span className="sim-sleep-hint">Tap to wake</span>
          </button>
        )}
        <span aria-hidden className="sim-glass" />
      </div>
    </div>
  );
}
