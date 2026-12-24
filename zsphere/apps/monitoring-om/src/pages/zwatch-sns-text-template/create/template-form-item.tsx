import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@zstack/design";
import React from "react";
import type { FieldPath, FieldValues, UseFormReturn } from "react-hook-form";
import { useFormContext } from "react-hook-form";

type NamePath = string | Array<string | number>;

const cn = (...classes: Array<string | undefined>) =>
  classes.filter(Boolean).join(" ");

export const toFieldPath = (name: NamePath): string =>
  Array.isArray(name) ? name.join(".") : name;

const setNestedValues = <TFieldValues extends FieldValues>(
  form: UseFormReturn<TFieldValues>,
  values: unknown,
  path: Array<string | number> = [],
) => {
  if (!values || typeof values !== "object" || Array.isArray(values)) {
    if (path.length > 0) {
      form.setValue(
        toFieldPath(path) as FieldPath<TFieldValues>,
        values as any,
        {
          shouldDirty: true,
          shouldValidate: true,
        },
      );
    }
    return;
  }

  Object.entries(values).forEach(([key, value]) => {
    setNestedValues(form, value, [...path, key]);
  });
};

export const createFormValueAdapter = <TFieldValues extends FieldValues>(
  form: UseFormReturn<TFieldValues>,
) => ({
  getFieldValue: (name: NamePath) =>
    form.getValues(toFieldPath(name) as FieldPath<TFieldValues>),
  setFieldsValue: (values: unknown) => setNestedValues(form, values),
});

interface TemplateFormItemProps {
  name?: NamePath;
  label?: React.ReactNode;
  required?: boolean;
  icon?: string;
  iconTooltip?: React.ReactNode;
  valuePropName?: "checked";
  changePropName?: "onValueChange";
  children?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  rules?: unknown[];
}

const mergeHandlers =
  <TArgs extends unknown[]>(
    first?: (...args: TArgs) => void,
    second?: (...args: TArgs) => void,
  ) =>
  (...args: TArgs) => {
    first?.(...args);
    second?.(...args);
  };

const bindChild = (
  children: React.ReactNode,
  field: {
    value: unknown;
    onChange: (...event: unknown[]) => void;
    onBlur: () => void;
  },
  valuePropName?: TemplateFormItemProps["valuePropName"],
  changePropName?: TemplateFormItemProps["changePropName"],
) => {
  if (!React.isValidElement(children)) {
    return children;
  }

  const childProps = children.props as {
    onBlur?: () => void;
    onChange?: (...args: unknown[]) => void;
    onValueChange?: (value: unknown) => void;
    onCheckedChange?: (checked: boolean | "indeterminate") => void;
  };

  if (valuePropName === "checked") {
    return React.cloneElement(children, {
      checked: Boolean(field.value),
      onChange: (checked: boolean) => field.onChange(checked),
      onCheckedChange: (checked: boolean | "indeterminate") =>
        field.onChange(checked === true),
    } as Partial<typeof childProps>);
  }

  if (changePropName === "onValueChange") {
    return React.cloneElement(children, {
      value: field.value ?? "",
      onValueChange: field.onChange,
      onBlur: mergeHandlers(field.onBlur, childProps.onBlur),
    } as Partial<typeof childProps>);
  }

  return React.cloneElement(children, {
    value: field.value ?? "",
    onChange: mergeHandlers(field.onChange, childProps.onChange),
    onBlur: mergeHandlers(field.onBlur, childProps.onBlur),
  } as Partial<typeof childProps>);
};

export const TemplateFormItem = <
  TFieldValues extends FieldValues = FieldValues,
>({
  name,
  label,
  required,
  iconTooltip,
  valuePropName,
  changePropName,
  children,
  className,
  style,
  rules,
}: TemplateFormItemProps) => {
  const form = useFormContext<TFieldValues>();
  const showRequired = required ?? Boolean(rules?.length);

  const content = name ? (
    <FormField
      control={form.control}
      name={toFieldPath(name) as FieldPath<TFieldValues>}
      render={({ field }) => (
        <>
          <FormControl>
            {bindChild(children, field, valuePropName, changePropName)}
          </FormControl>
          <FormMessage />
        </>
      )}
    />
  ) : (
    children
  );

  return (
    <FormItem
      className={cn(
        "mb-3 flex min-h-8 min-w-0 flex-row gap-2 last:mb-0",
        className,
      )}
      style={style}
    >
      {label ? (
        <FormLabel
          required={showRequired}
          info={iconTooltip}
          className="flex min-h-8 shrink-0"
        >
          {label}
        </FormLabel>
      ) : null}
      <div className="flex min-h-8 min-w-0 flex-1 flex-col justify-center">
        {content}
      </div>
    </FormItem>
  );
};
