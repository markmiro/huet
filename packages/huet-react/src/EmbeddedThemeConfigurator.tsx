import { Popover } from "@base-ui/react/popover";
import { IconCheck, IconChevronDown, IconPlus } from "@tabler/icons-react";
import React, { useLayoutEffect, useState } from "react";
import { themes as presets, type Theme } from "huet";
import { resolveTheme } from "huet/internal";

import { useThemeConfigurator } from "./context";
import { ConfiguratorRoot, type ThemeConfiguratorProps } from "./ThemeConfigurator";
import { HSpace } from "./private/AllExceptFirst";
import Button, { JsonUploadButton } from "./private/Button";
import ConfiguratorPortal, { injectStyles } from "./private/ConfiguratorPortal";
import EditTheme from "./private/EditTheme";
import Tabs, { TabPanel, tabEnum, type Tab } from "./private/Tabs";
import usePersistentState, { asBoolean } from "./private/persistentState";
import { usePortalContainer } from "./private/ui/portal";
import { Switch } from "./private/ui/switch";
import ErrorBoundary from "./private/ErrorBoundary";
import ThemeDeck, { MiniDeck } from "./private/ThemeDeck";
import ThemeMiniMap from "./private/ThemeMiniMap";
import cx from "./private/cx";

/**
 * How the button sits on the page:
 * - `contrast`: inverted, so it's dark on light themes and light on dark ones
 * - `outlined`: a full-contrast border on the page background
 * - `blended`: no border until it's open, so it blends into the background
 */
export type EmbeddedThemeConfiguratorMode = "contrast" | "outlined" | "blended";

export interface EmbeddedThemeConfiguratorProps extends ThemeConfiguratorProps {
  mode?: EmbeddedThemeConfiguratorMode;
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
  /** Inline styles for the wrapper, such as margins */
  style?: React.CSSProperties;
}

// The panel's focus ring shows on any focus. Here, only for the keyboard, so
// opening the popover with a click doesn't ring the first theme.
const keyboardFocusOnly = "hc:not-focus-visible:shadow-none!";

/*
  Like the theme cards in the panel, each option shows a different theme, so
  its colors come from the theme's solver and are set inline. Hover colors
  can't be inline, so they go through variables.
*/
function ThemeOption({
  name,
  theme,
  isSelected,
  isEdited,
  onSelect,
}: {
  name: string;
  theme: Theme;
  isSelected: boolean;
  /** Shows "Edited" beside the name */
  isEdited?: boolean;
  onSelect: () => void;
}) {
  const { background } = useThemeConfigurator();
  const preview = resolveTheme(theme, { background });
  const { root: bg, step } = preview;
  const fg = step(bg, 100);
  // A subtle edge keeps the list calm; only the selected theme gets a strong one
  const border = isSelected ? fg.hex : step(bg, 15).hex;
  const hoverBorder = isSelected ? fg.hex : step(bg, 40).hex;

  return (
    <button
      type="button"
      aria-pressed={isSelected}
      onClick={onSelect}
      className={cx(
        "hc:flex hc:items-center hc:gap-[.75em] hc:w-full hc:py-[.5em] hc:px-[.625em]",
        "hc:rounded-md hc:border hc:cursor-pointer hc:text-left",
        keyboardFocusOnly,
        "hc:border-(color:--item-border) hc:hover:border-(color:--item-border-hover)",
      )}
      style={
        {
          backgroundColor: bg.hex,
          color: fg.hex,
          "--item-border": border,
          "--item-border-hover": hoverBorder,
        } as React.CSSProperties
      }
    >
      <ThemeMiniMap theme={preview} bg={bg} />
      <span className="hc:grow">{name}</span>
      {isEdited && <span className="hc:opacity-70">Edited</span>}
      <IconCheck
        size="1em"
        stroke={2.5}
        className={cx("hc:shrink-0", !isSelected && "hc:invisible")}
      />
    </button>
  );
}

/** The `themes` to pick from, and what can be done with the picked one. */
function ThemeList({ onCreate }: { onCreate: () => void }) {
  const { theme, setTheme, themes, name, editedFrom, reset, list } = useThemeConfigurator();
  const isListed = name !== undefined;
  const canRemove = list && isListed && Object.keys(themes).length > 1;
  return (
    <>
      <div className="hc:flex hc:flex-col hc:gap-[.375em] hc:p-2 hc:flex-auto hc:min-h-0 hc:overflow-y-auto hc:overscroll-contain">
        {!isListed && (
          <ThemeOption name={editedFrom ?? "Custom"} theme={theme} isSelected isEdited onSelect={() => {}} />
        )}
        {Object.entries(themes).map(([listedName, listed]) => {
          const isSelected = listedName === name;
          // The edited theme stands in for the one it came from
          if (!isListed && listedName === editedFrom) return null;
          return (
            <ThemeOption
              key={listedName}
              name={listedName}
              theme={listed}
              isSelected={isSelected}
              onSelect={() => !isSelected && setTheme(listed)}
            />
          );
        })}
        {list && (
          <button
            type="button"
            onClick={() => {
              list.create();
              onCreate();
            }}
            className={cx(
              "huet-border-30 hc:flex hc:items-center hc:justify-center hc:gap-[.5em] hc:w-full hc:py-[.625em]",
              "hc:rounded-md hc:border hc:border-dashed hc:cursor-pointer hc:tint-hover huet-text-70",
              keyboardFocusOnly,
            )}
          >
            <IconPlus size="1em" stroke={2} />
            New theme
          </button>
        )}
      </div>
      {/* HSpace gives every child a slot, so hidden actions are left out rather than `false` */}
      <HSpace growEach className="hc:p-2 hc:border-t">
        {[
          <JsonUploadButton key="import" onUpload={(imported, fileName) => (list ? list.add(fileName, imported) : setTheme(imported))}>
            Import
          </JsonUploadButton>,
          !isListed && list && (
            <Button key="save" onClick={list.saveAsNew}>
              Save as New
            </Button>
          ),
          editedFrom !== undefined && (
            <Button key="reset" verify={`Discard your edits and go back to ${editedFrom}?`} onClick={reset}>
              Reset
            </Button>
          ),
          canRemove && (
            <Button key="remove" verify={`Remove ${name}?`} onClick={() => list.remove(name)}>
              Remove
            </Button>
          ),
        ].filter(Boolean)}
      </HSpace>
    </>
  );
}

/**
 * The popover's Themes and Edit Theme tabs, and the switch to theme the popover
 * itself. Memoized: the picker renders with every edit, and the tabs don't change.
 */
const Configurator = React.memo(function Configurator({
  shouldThemeSelf,
  onShouldThemeSelfChange,
}: {
  shouldThemeSelf: boolean;
  onShouldThemeSelfChange: (value: boolean) => void;
}) {
  // Opened by the deck's Edit button, so it starts there rather than on the list
  const [currentTab, setCurrentTab] = useState<Tab>(tabEnum.EDIT_THEME);
  return (
    <>
      <Tabs currentTab={currentTab} onTabChange={setCurrentTab}>
        <TabPanel tab={tabEnum.THEMES} className="hc:flex hc:flex-col hc:flex-auto hc:min-h-0">
          <ThemeList onCreate={() => setCurrentTab(tabEnum.EDIT_THEME)} />
        </TabPanel>
        <TabPanel tab={tabEnum.EDIT_THEME} className="hc:flex-auto hc:min-h-0 hc:overflow-y-auto hc:overscroll-contain">
          <EditTheme />
        </TabPanel>
      </Tabs>
      <div className="huet-bg-5 huet-border-10 hc:border-t hc:px-[1.25em] hc:py-[.5em]">
        <Switch label="Theme the themer" checked={shouldThemeSelf} onCheckedChange={onShouldThemeSelfChange} />
      </div>
    </>
  );
});

/** Base UI's portal, into the configurator's own container so its styles apply. */
function PanelPortal({ children }: { children?: React.ReactNode }) {
  const container = usePortalContainer();
  return <Popover.Portal container={container}>{children}</Popover.Portal>;
}

function Picker({
  mode = "contrast",
  side = "bottom",
  align = "end",
  style,
}: Pick<EmbeddedThemeConfiguratorProps, "mode" | "side" | "align" | "style">) {
  const { theme, resolved, background, name = "Custom" } = useThemeConfigurator();
  const [isOpen, setIsOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  // Shared with the floating panel's switch
  const [shouldThemeSelf, setShouldThemeSelf] = usePersistentState("themer:shouldThemeSelf", true, asBoolean);
  useLayoutEffect(injectStyles, []);

  const { root: page, step } = resolved;
  const fg = step(page, 100);
  // In contrast mode the button is its own inverted surface
  const surface = mode === "contrast" ? fg : page;
  const buttonStyle = {
    color: step(surface, 100).hex,
    // Contrast mode's fill shows through a transparent border, so its hover
    // color reaches the edge
    borderColor:
      mode === "outlined" || (mode === "blended" && isOpen) ? fg.hex : "transparent",
    // Other modes don't know the exact surface they sit on, so they tint it
    "--trigger-bg": mode === "contrast" ? surface.hex : "transparent",
    "--trigger-hover":
      mode === "contrast"
        ? step(surface, 6).hex
        : `color-mix(in srgb, ${fg.hex} 8%, transparent)`,
  } as React.CSSProperties;

  return (
    <Popover.Root
      open={isOpen}
      onOpenChange={(open) => {
        setIsOpen(open);
        // It always opens on the deck. Closing keeps what's shown while it animates out.
        if (open) setIsEditing(false);
      }}
    >
      {/* Its own scoped container, so the host page's CSS can't restyle it */}
      <span data-huet-configurator="" style={{ fontSize: "inherit", ...style }}>
        <Popover.Trigger
          aria-label={`Theme: ${name}`}
          title={name}
          className={cx(
            "hc:inline-flex hc:items-center hc:gap-[.5em] hc:py-[.375em] hc:pl-[.5em] hc:pr-[.375em]",
            "hc:rounded-md hc:border hc:cursor-pointer",
            keyboardFocusOnly,
            "hc:bg-(--trigger-bg) hc:hover:bg-(--trigger-hover)",
          )}
          style={buttonStyle}
        >
          <MiniDeck rivet={surface.hex} />
          <IconChevronDown
            size="1em"
            stroke={2}
            className={cx("hc:shrink-0 hc:transition-transform hc:duration-150", isOpen && "hc:rotate-180")}
          />
        </Popover.Trigger>
      </span>
      <ConfiguratorPortal theme={shouldThemeSelf ? theme : presets.Base} background={background}>
        <PanelPortal>
          <Popover.Positioner side={side} align={align} sideOffset={6} collisionPadding={8} className="hc:z-[1000] hc:pointer-events-none">
            {isEditing ? (
              <Popover.Popup
                key="editor"
                aria-label="Theme Configurator"
                className={cx(
                  "huet-bg-0 huet-border-100 hc:border hc:rounded-lg hc:outline-none hc:font-ui hc:text-[.875rem]",
                  // As the panel's: 16% of the foreground, scaled by the theme's contrast
                  "hc:shadow-[0_6px_24px_color-mix(in_srgb,var(--huet-foreground)_calc(16%*var(--huet-configurator-contrast,1)),transparent)]",
                  "hc:pointer-events-auto hc:overflow-hidden hc:flex hc:flex-col hc:w-[30em] hc:max-w-(--available-width)",
                  // The same size on both tabs, so switching doesn't move the edges
                  "hc:h-[min(52em,var(--available-height))]",
                )}
              >
                <Configurator shouldThemeSelf={shouldThemeSelf} onShouldThemeSelfChange={setShouldThemeSelf} />
              </Popover.Popup>
            ) : (
              // No box of its own: clicks between the blades reach the page, and close it
              <Popover.Popup key="deck" aria-label="Themes" className="hc:group hc:outline-none hc:font-ui">
                <ThemeDeck onEdit={() => setIsEditing(true)} />
              </Popover.Popup>
            )}
          </Popover.Positioner>
        </PanelPortal>
      </ConfiguratorPortal>
    </Popover.Root>
  );
}

/**
 * A compact theme picker to place anywhere on the page: a miniature color
 * deck with a blade for each of `themes`, the current one pulled out. Clicking
 * it fans out the full-size deck to pick from. Edit, on the deck's cover, opens the configurator in a popover:
 * a Themes tab with `themes`, and an Edit Theme tab. It takes the same props as
 * ThemeConfigurator, so the two stay in sync when given the same `value`.
 */
export default function EmbeddedThemeConfigurator({
  mode,
  side,
  align,
  style,
  ...props
}: EmbeddedThemeConfiguratorProps) {
  return (
    <ErrorBoundary componentName="Embedded Theme Configurator">
      <ConfiguratorRoot {...props}>
        <Picker mode={mode} side={side} align={align} style={style} />
      </ConfiguratorRoot>
    </ErrorBoundary>
  );
}
