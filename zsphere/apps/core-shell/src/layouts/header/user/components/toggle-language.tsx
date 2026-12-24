import {
  Dropdown,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  toast,
} from "@zstack/design";
import { Icon } from "@zstack/icon";
import { platformStore } from "@zstack/zsphere-platform-store";
import {
  getZsvBuiltInCompanionLocale,
  isZsvLocaleCode,
} from "@zstack/zsphere-utils";
import classNames from "classnames";
import React from "react";
import { useIntl } from "react-intl";

import { useLocaleChoices } from "../../../../components/locale-provider";
import { shouldRenderLanguageSwitcher } from "../../../../utils/locale-mode";

import styles from "../../style.module.less";

interface ToggleLanguageProps {
  type?: "normal" | "dropdown" | "simple";
  className?: string;
}

function LanguageChooser({
  type = "dropdown",
  className,
}: ToggleLanguageProps) {
  const intl = useIntl();
  const { locale: language, choices, refreshCatalog, switchLocale } =
    useLocaleChoices();
  const label =
    choices.find(({ locale }) => locale === language)?.label ?? language;
  const labelLang = isZsvLocaleCode(language) ? language : undefined;
  const title = intl.formatMessage({
    id: "toggle.language",
    defaultMessage: "Switch Language",
  });

  const changeLocale = async (locale: string) => {
    const previousLocale = platformStore.getState().locale;
    try {
      if (!(await switchLocale(locale))) return;
    } catch (error) {
      console.error("Language switch failed:", error);
      toast({
        title: intl.formatMessage({
          id: "error.module.loading.description",
          defaultMessage: "Module loading failed, please try again later",
        }),
        variant: "destructive",
      });
      return;
    }

    if (platformStore.getState().locale !== locale) return;
    const builtIn = getZsvBuiltInCompanionLocale(locale);
    if (builtIn === getZsvBuiltInCompanionLocale(previousLocale)) return;
    const pathname = window.location.pathname;
    if (pathname === "/zmigrate" || pathname.startsWith("/zmigrate/")) {
      window.location.reload();
    }
  };

  const handleOpen = (open: boolean) => {
    if (open) void refreshCatalog();
  };
  if (type === "normal") {
    return (
      <DropdownMenuSub onOpenChange={handleOpen}>
        <DropdownMenuSubTrigger className={className}>
          <span className="flex items-center">
            <Icon type="system-translation" className={styles.translationIcon} />
            {title}
          </span>
          <span className="ml-auto pl-2" lang={labelLang}>
            {label}
          </span>
        </DropdownMenuSubTrigger>
        <DropdownMenuSubContent>
          <DropdownMenuRadioGroup
            data-language-menu
            value={language}
            aria-label={title}
          >
            {choices.map(({ locale, label }) => (
              <DropdownMenuRadioItem
                key={locale}
                value={locale}
                onSelect={() => void changeLocale(locale)}
              >
                <span lang={isZsvLocaleCode(locale) ? locale : undefined}>
                  {label}
                </span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuSubContent>
      </DropdownMenuSub>
    );
  }

  return (
    <Dropdown
      items={choices.map(({ locale, label }) => ({
        key: locale,
        label: (
          <div
            className={styles.menuItem}
            aria-current={language === locale ? "true" : undefined}
          >
            <span lang={isZsvLocaleCode(locale) ? locale : undefined}>
              {label}
            </span>
            {language === locale && (
              <Icon type="checkmark" color="info" colorNumber={600} />
            )}
          </div>
        ),
      }))}
      onOpenChange={handleOpen}
      onSelect={({ key }) => void changeLocale(String(key))}
    >
      <button
        type="button"
        aria-label={title}
        className={classNames(
          "border-0 bg-transparent",
          type === "simple"
            ? styles.toggleLanguageBtn
            : styles.dropdownToggleLanguage,
          className,
        )}
      >
        {type === "simple" ? (
          <Icon type="system-translation" className={styles.translationIcon} />
        ) : (
          <Icon type="globe-2" />
        )}
        <span className={styles.text} lang={labelLang}>
          {label}
        </span>
        <Icon type="arrow-ios-down" />
      </button>
    </Dropdown>
  );
}

export default function ToggleLanguage(props: ToggleLanguageProps) {
  if (!shouldRenderLanguageSwitcher()) return null;
  return <LanguageChooser {...props} />;
}
