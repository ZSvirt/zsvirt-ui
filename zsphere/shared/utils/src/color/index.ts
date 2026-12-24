import palette from "./palette";

export namespace Color {
  export type ISemantic =
    | "positive"
    | "info"
    | "alert"
    | "danger"
    | "pending"
    | "disabled"
    | "normal";
  export type ITheme =
    | "blue"
    | "violet"
    | "purple"
    | "red"
    | "yellow"
    | "yellow-green"
    | "green"
    | "teal";
  export type IMode = "dark" | "light";
  export type ISemanticNumber = 50 | 100 | 200 | 300 | 400 | 500 | 600;
  export type IThemeNumber =
    | 50
    | 100
    | 200
    | 300
    | 400
    | 500
    | 600
    | 700
    | 800
    | 900;
  export type INeutralNumber =
    | 0
    | 50
    | 100
    | 200
    | 300
    | 400
    | 500
    | 600
    | 700
    | 800
    | 900;
}

const getThemeColor = (
  theme: Color.ITheme,
  mode: Color.IMode = "light",
  number: Color.IThemeNumber = 600,
): string => {
  const colors = palette[mode][theme] as Record<string, string>;
  return colors[`@color-${number}`] || "";
};

const getNeutralColor = (
  mode: Color.IMode = "light",
  number: Color.INeutralNumber = 700,
): string => {
  const colors = palette[mode].neutral as Record<string, string>;
  return colors[`@neutral-${number}`] || "";
};

const getSemanticColor = (
  semantic: Color.ISemantic,
  mode: Color.IMode = "light",
  number: Color.ISemanticNumber = 500,
): string => {
  const colors = palette[mode].semantic as Record<string, string>;
  if (semantic === "disabled") {
    return getNeutralColor(mode, number);
  }
  return colors[`@${semantic}-${number}`] || "";
};

const tagColorMap = new Map<string, string>();
//将3.x系统中遗留的tag颜色转换成主题色
tagColorMap.set("#186EAE", getThemeColor("blue", "light", 600));
tagColorMap.set("#2CA6E6", getThemeColor("teal", "light", 600));
tagColorMap.set("#7385A8", getThemeColor("violet", "light", 600));
tagColorMap.set("#8A65D4", getThemeColor("purple", "light", 600));
tagColorMap.set("#D14B52", getThemeColor("red", "light", 600));
tagColorMap.set("#DF9900", getThemeColor("yellow", "light", 600));
tagColorMap.set("#918A12", getThemeColor("yellow-green", "light", 600));
tagColorMap.set("#318857", getThemeColor("green", "light", 600));

const getTagColor = (originColor: string): string => {
  return tagColorMap.get(originColor) || originColor;
};

/**
 * 根据百分比获取颜色值
 */
const getPercentageColor = (
  percent: number,
  isInverse: boolean = false,
): string => {
  if (!isInverse) {
    if (percent > 80) {
      return getSemanticColor("danger", "light", 500);
    }
    if (percent > 60) {
      return getSemanticColor("alert", "light", 500);
    }
    return getSemanticColor("info", "light", 500);
  }
  if (percent < 20) {
    return getSemanticColor("danger", "light", 500);
  }
  if (percent < 40) {
    return getSemanticColor("alert", "light", 500);
  }
  return getSemanticColor("info", "light", 500);
};

export {
  palette,
  getSemanticColor,
  getNeutralColor,
  getThemeColor,
  getTagColor,
  getPercentageColor,
};
