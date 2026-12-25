import React, { memo, useCallback, useRef, useState } from "react";
import { checkTheme, colorModels, type ColorModel, type HueRampSettings, type RecolorSettings, type Theme } from "huet";
import { defaultFlare, defaultHueRamp } from "huet/internal";

import { useThemeConfigurator } from "../context";
import BackgroundSlider from "./BackgroundSlider";
import BaseColors from "./BaseColors";
import cx from "./cx";
import Hues from "./Hues";
import PageColors from "./PageColors";
import ThemeHeader from "./ThemeHeader";
import { Button } from "./ui/button";
import { NumberField } from "./ui/number-field";
import { SettingsPopover } from "./ui/popover";
import { Select } from "./ui/select";
import { Slider } from "./ui/slider";
import { Switch } from "./ui/switch";

// What the badge and "Reset to defaults" treat as normal. Most presets blend in
// lab; the library's own default, for themes that leave it out, is oklab.
const usualColorModel: ColorModel = "lab";
const defaultSignalLightness = { onLight: 0.49, onDark: 0.49 };
/** Changes some of the theme's fields. It's the same function from one edit to the next. */
type Edit = (changes: Partial<Theme>) => void;

function Section({
  title,
  actions,
  children,
}: {
  title: string;
  actions?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <section className="huet-border-10 hc:flex hc:flex-col hc:gap-[.75em] hc:px-[1.25em] hc:py-[1em] hc:border-t">
      <div className="hc:flex hc:items-center hc:justify-between hc:min-h-[1.875em]">
        <h3 className="hc:font-semibold">{title}</h3>
        <div className="hc:flex hc:items-center hc:gap-[.25em]">{actions}</div>
      </div>
      {children}
    </section>
  );
}

/** A labeled slider with a number field beside it, for a 0–1 setting shown as a percentage. */
function PercentSetting({
  label,
  value,
  onChange,
  max = 1,
  step = 1,
  allowOverMax,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  max?: number;
  /** In percentage points */
  step?: number;
  /** Lets typed values go over `max`, shown in red */
  allowOverMax?: boolean;
}) {
  const isOver = value > max + 1e-9;
  return (
    <div className="hc:flex hc:flex-col hc:gap-[.25em]">
      <span className={cx(isOver && "huet-text-red-100")}>{label}</span>
      <div className="hc:flex hc:items-center hc:gap-[.75em]">
        <Slider
          label={label}
          min={0}
          max={max * 100}
          step={step}
          value={Math.min(value, max) * 100}
          onValueChange={(percent) => onChange(percent / 100)}
          invalid={isOver}
        />
        <NumberField
          label={label}
          min={0}
          max={max * 100}
          step={step}
          suffix="%"
          value={Math.round((value * 100) / step) * step}
          onValueChange={(percent) => onChange(Math.max(0, percent) / 100)}
          allowOutOfRange={allowOverMax}
          invalid={isOver}
        />
      </div>
    </div>
  );
}

/**
 * How the neutral ramp blends, the theme's contrast, and the screen flare its
 * amounts are spaced for. They're easy to get wrong, so they're tucked away,
 * with a dot when any isn't the default. Contrast goes up to 100% here and
 * flare to 10%; a theme already above that shows in red.
 */
const BaseColorSettings = memo(function BaseColorSettings({
  colorModel = "oklab",
  contrast = 1,
  flare = defaultFlare,
  edit,
}: Pick<Theme, "colorModel" | "contrast" | "flare"> & { edit: Edit }) {
  const changed = Number(colorModel !== usualColorModel) + Number(contrast !== 1) + Number(flare !== defaultFlare);
  return (
    <SettingsPopover label="Blending and contrast" title="Blending and contrast" changed={changed}>
      <div className="hc:flex hc:flex-col hc:gap-[.25em]">
        <span>Blend base colors in</span>
        <Select
          label="Blend base colors in"
          value={colorModel}
          onValueChange={(colorModel) => edit({ colorModel })}
          options={colorModels}
          describe={(option) => (option === usualColorModel ? "recommended" : undefined)}
        />
      </div>
      <PercentSetting
        label="Contrast"
        value={contrast}
        onChange={(next) => edit({ contrast: next === 1 ? undefined : next })}
        allowOverMax
      />
      {contrast > 1 && (
        <p className="huet-text-red-100 hc:text-[.875em]">
          Above 100%, contrast amounts reach full strength sooner, which can look harsh.
        </p>
      )}
      <PercentSetting
        label="Screen flare"
        value={flare}
        onChange={(next) => edit({ flare: Math.abs(next - defaultFlare) < 1e-9 ? undefined : next })}
        max={0.1}
        step={0.1}
        allowOverMax
      />
      <p className="huet-text-60 hc:text-[.875em]">
        Light a screen adds to every color, which hides small steps near black. More flare makes
        amounts such as huet-bg-5 step further on dark backgrounds.
      </p>
      {changed > 0 && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => edit({ colorModel: usualColorModel, contrast: undefined, flare: undefined })}
        >
          Reset to defaults
        </Button>
      )}
    </SettingsPopover>
  );
});

const SignalSettings = memo(function SignalSettings({
  signalLightness: signal = defaultSignalLightness,
  edit,
}: Pick<Theme, "signalLightness"> & { edit: Edit }) {
  // No badge: nearly every preset sets its own
  return (
    <SettingsPopover label="Signal lightness" title="Signal lightness">
      <p className="huet-text-60 hc:text-[.875em]">
        Where classes such as huet-text-red-100 land on each hue’s dark → hue → light ramp.
      </p>
      <PercentSetting
        label="On light backgrounds"
        value={signal.onLight}
        onChange={(onLight) => edit({ signalLightness: { ...signal, onLight } })}
      />
      <PercentSetting
        label="On dark backgrounds"
        value={signal.onDark}
        onChange={(onDark) => edit({ signalLightness: { ...signal, onDark } })}
      />
    </SettingsPopover>
  );
});

/** A labeled slider with a number field beside it, for a setting measured in APCA lightness contrast (Lc) or L*. */
function LcSetting({
  label,
  value,
  onChange,
  min,
  max,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
}) {
  return (
    <div className="hc:flex hc:flex-col hc:gap-[.25em]">
      <span>{label}</span>
      <div className="hc:flex hc:items-center hc:gap-[.75em]">
        <Slider label={label} min={min} max={max} value={value} onValueChange={onChange} />
        <NumberField label={label} min={min} max={max} value={value} onValueChange={onChange} />
      </div>
    </div>
  );
}

/**
 * Experimental: places hues on a ramp through each hue's own color (the
 * theme's `hueRamp`). Off leaves the theme without the field, so hues use
 * signal lightness as before.
 */
function PunchyHues({ theme, edit }: { theme: Theme; edit: (changes: Partial<Theme>) => void }) {
  const isOn = theme.hueRamp !== undefined;
  const settings = { ...defaultHueRamp, ...theme.hueRamp };
  const set = (changes: HueRampSettings) => edit({ hueRamp: { ...theme.hueRamp, ...changes } });
  return (
    <div className="hc:flex hc:flex-col hc:gap-[.5em]">
      <Switch label="Punchy hues" checked={isOn} onCheckedChange={(on) => edit({ hueRamp: on ? {} : undefined })} />
      {isOn && (
        <>
          <p className="huet-text-60 hc:text-[.875em]">
            Each hue keeps its own color as a fill. Its text and borders start from that fill. Signal lightness
            isn’t used.
          </p>
          <LcSetting
            label="Fills stand off their background by (Lc)"
            min={0}
            max={45}
            value={settings.standOff}
            onChange={(standOff) => set({ standOff })}
          />
          <LcSetting
            label="Hue text and borders read at (Lc)"
            min={30}
            max={90}
            value={settings.textContrast}
            onChange={(textContrast) => set({ textContrast })}
          />
          <Switch
            label="Keep hues between the base colors"
            checked={settings.withinNeutral}
            onCheckedChange={(withinNeutral) => set({ withinNeutral })}
          />
        </>
      )}
    </div>
  );
}

/** What the switch turns on: enough for red and green to look apart on nearly every preset. */
const usualHueSpread = 16;

/** Experimental: sets hues apart in lightness (the theme's `hueSpread`). Off leaves the field out. */
function HueSpread({ value, edit }: { value: number | undefined; edit: Edit }) {
  return (
    <div className="hc:flex hc:flex-col hc:gap-[.5em]">
      <Switch label="Spread hues" checked={!!value} onCheckedChange={(on) => edit({ hueSpread: on ? usualHueSpread : undefined })} />
      {!!value && (
        <>
          <p className="huet-text-60 hc:text-[.875em]">
            Sets red apart from green in lightness, for people with red-green color blindness. Tints stay as they are.
          </p>
          <LcSetting label="Red and green differ by (L*)" min={12} max={30} value={value} onChange={(hueSpread) => edit({ hueSpread })} />
        </>
      )}
    </div>
  );
}

/** A switch for theming images or SVGs, with tint and strength behind "⋯". Off is strength 0. */
const Recoloring = memo(function Recoloring({
  label,
  field,
  value,
  edit,
}: {
  label: string;
  /** Which of the theme's settings this switches */
  field: "images" | "svgs";
  value: RecolorSettings | undefined;
  edit: Edit;
}) {
  const onChange = (settings: RecolorSettings) => edit({ [field]: settings });
  const settings = { strength: 1, tint: 1, ...value };
  const isOn = settings.strength > 0;
  const changed = Number(settings.tint !== 1) + Number(isOn && settings.strength !== 1);
  return (
    <Switch
      label={label}
      checked={isOn}
      onCheckedChange={(on) => onChange({ ...settings, strength: on ? 1 : 0 })}
    >
      {isOn && (
        <SettingsPopover label={`${label} settings`} title={label} changed={changed}>
          <PercentSetting label="Tint" value={settings.tint} onChange={(tint) => onChange({ ...settings, tint })} />
          <PercentSetting
            label="Strength"
            value={settings.strength}
            onChange={(strength) => onChange({ ...settings, strength })}
          />
        </SettingsPopover>
      )}
    </Switch>
  );
});

/** Edits every part of the theme, and the page's background when the page allows it. */
export default function EditTheme() {
  const { theme, setTheme, background, setBackground, pageColors } = useThemeConfigurator();
  // Dragging a color edits the theme on every frame. The sections that edit
  // doesn't touch are memoized on their own fields, so `edit` has to stay
  // the same function: it reads the theme as of the last render.
  const latest = useRef(theme);
  latest.current = theme;
  const edit = useCallback<Edit>(
    (changes) => {
      const next = { ...latest.current, ...changes };
      // Settings back at their defaults are left out, so the theme still matches its preset
      for (const key of Object.keys(changes) as (keyof Theme)[]) if (next[key] === undefined) delete next[key];
      setTheme(next);
    },
    [setTheme],
  );
  const editColors = useCallback((colors: Theme["colors"]) => edit({ colors }), [edit]);
  // The base colors last refused for running backwards. The message stays
  // until the theme's base colors change, by a valid pick or another theme.
  const [refusedOn, setRefusedOn] = useState<readonly string[]>();
  const editNeutral = (neutral: string[]) => {
    try {
      checkTheme({ ...theme, neutral });
    } catch {
      // A lightest color darker than the darkest has no ramp. Keep the last
      // valid theme, so the page and the panel keep rendering.
      setRefusedOn(theme.neutral);
      return;
    }
    setRefusedOn(undefined);
    edit({ neutral });
  };

  return (
    <div className="hc:flex hc:flex-col hc:pb-[.5em]">
      <ThemeHeader />
      {setBackground && (
        <Section
          title="Background"
          actions={<span className="huet-text-60 hc:tabular-nums">{Math.round(background * 100)}%</span>}
        >
          <BackgroundSlider theme={theme} background={background} onChange={setBackground} />
        </Section>
      )}
      <Section
        title="Base colors"
        actions={<BaseColorSettings colorModel={theme.colorModel} contrast={theme.contrast} flare={theme.flare} edit={edit} />}
      >
        <BaseColors colors={theme.neutral} colorModel={theme.colorModel} onChange={editNeutral} />
        {refusedOn === theme.neutral && (
          <p role="alert" className="huet-text-red-100">
            The lightest color has to be lighter than the darkest.
          </p>
        )}
      </Section>
      <Section title="Hues" actions={!theme.hueRamp && <SignalSettings signalLightness={theme.signalLightness} edit={edit} />}>
        <Hues colors={theme.colors} onChange={editColors} withLightness={theme.hueRamp !== undefined} />
        <PunchyHues theme={theme} edit={edit} />
        <HueSpread value={theme.hueSpread} edit={edit} />
      </Section>
      {Object.keys(pageColors).length > 0 && (
        <Section title="Page colors">
          <PageColors />
        </Section>
      )}
      <Section title="Images">
        <div className="hc:flex hc:flex-col hc:gap-[.25em]">
          <Recoloring label="Theme images" field="images" value={theme.images} edit={edit} />
          <Recoloring label="Theme SVGs" field="svgs" value={theme.svgs} edit={edit} />
        </div>
      </Section>
    </div>
  );
}
