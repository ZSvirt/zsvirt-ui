import {
  Button,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
} from "@zstack/design";
import { Icon } from "@zstack/icon";
import { get } from "lodash-es";
import React from "react";
import type {
  FieldArrayPath,
  FieldArrayWithId,
  FieldValues,
  Path,
  UseFormReturn,
} from "react-hook-form";
import { useIntl } from "react-intl";

import style from "./style.module.less";

type FieldArrayRows<TFieldValues extends FieldValues> = FieldArrayWithId<
  TFieldValues,
  FieldArrayPath<TFieldValues>,
  "id"
>[];

interface BaseListFieldProps<TFieldValues extends FieldValues> {
  form: UseFormReturn<TFieldValues>;
  name: FieldArrayPath<TFieldValues>;
  fields: FieldArrayRows<TFieldValues>;
  onAdd: () => void;
  onRemove: (index: number) => void;
  label: React.ReactNode;
  addLabel: React.ReactNode;
  required?: boolean;
  addable?: boolean;
}

interface PhoneListFieldProps<
  TFieldValues extends FieldValues,
> extends BaseListFieldProps<TFieldValues> {
  phoneLabel: React.ReactNode;
  phoneInputClassName?: string;
  withRemark?: boolean;
}

const getArrayErrorMessage = <TFieldValues extends FieldValues>(
  form: UseFormReturn<TFieldValues>,
  name: FieldArrayPath<TFieldValues>,
) => {
  const error = get(form.formState.errors, name) as
    | { message?: string; root?: { message?: string } }
    | undefined;
  const message = error?.root?.message ?? error?.message;
  return typeof message === "string" ? message : undefined;
};

interface MemberTableHeaderProps {
  firstColumn: React.ReactNode;
}

const MemberTableHeader = ({ firstColumn }: MemberTableHeaderProps) => {
  const intl = useIntl();
  const labels = [
    firstColumn,
    intl.formatMessage({ id: "remark", defaultMessage: "备注" }),
    intl.formatMessage({ id: "operation", defaultMessage: "操作" }),
  ];
  return (
    <div
      role="row"
      className="grid h-[38px] grid-cols-[45%_45%_10%] items-center border-b border-neutral-300 leading-[22px] text-neutral-600"
    >
      {labels.map((label, index) => (
        <div key={index} role="columnheader" className="relative px-2">
          <span className={index === 0 ? "relative top-[5px]" : undefined}>
            {label}
            {index === 0 ? (
              <span className="text-danger-500 ml-1">*</span>
            ) : null}
          </span>
          <span
            aria-hidden="true"
            className="absolute top-1/2 right-0 h-3 w-0.5 -translate-y-1/2 rounded-[1px] bg-neutral-300"
          />
        </div>
      ))}
    </div>
  );
};

interface MemberListValidationProps {
  message?: string;
}

const MemberListValidation = ({ message }: MemberListValidationProps) => (
  // The previous required-list control reserved 32px even without an error.
  <div data-list-validation-space className="flex flex-col pt-8">
    {message ? (
      <div className="text-danger-500 mt-1 mb-3 text-xs leading-5">
        {message}
      </div>
    ) : null}
  </div>
);

export const AtPersonPhoneListField = <TFieldValues extends FieldValues>({
  form,
  name,
  fields,
  onAdd,
  onRemove,
  label,
  addLabel,
  phoneLabel,
  required,
  addable = true,
  phoneInputClassName = "!w-[295px]",
  withRemark = false,
}: PhoneListFieldProps<TFieldValues>) => {
  const intl = useIntl();
  const arrayError = getArrayErrorMessage(form, name);

  return (
    <FormItem
      className={
        withRemark ? "flex flex-row gap-[10px]" : "flex flex-row gap-2"
      }
    >
      <FormLabel
        required={required}
        className={withRemark ? "flex h-8" : "mt-[5px] flex"}
      >
        {label}
      </FormLabel>
      <div className={withRemark ? style.tableSelect : "flex flex-col"}>
        <div
          role={withRemark && fields.length ? "table" : undefined}
          className={
            withRemark && fields.length
              ? "overflow-hidden rounded-sm border border-neutral-300"
              : undefined
          }
        >
          {withRemark && fields.length ? (
            <MemberTableHeader firstColumn={phoneLabel} />
          ) : null}
          {fields.map((field, index) => (
            <div
              key={field.id}
              role={withRemark ? "row" : undefined}
              className={
                withRemark
                  ? "grid min-h-10 grid-cols-[45%_45%_10%] items-start border-b border-neutral-200 py-1 last:border-b-0"
                  : "mb-1 flex flex-row items-start gap-1 last:mb-0"
              }
            >
              <div
                role={withRemark ? "cell" : undefined}
                className={
                  withRemark
                    ? "flex min-w-0 items-start gap-1 px-2"
                    : "flex items-start gap-1"
                }
              >
                <FormField
                  control={form.control}
                  name={`${name}.${index}.areaCode` as Path<TFieldValues>}
                  render={({ field: areaCodeField }) => (
                    <FormItem>
                      <div className={style.areaCodeControl}>
                        <FormControl>
                          <Input {...areaCodeField} className="!w-20" />
                        </FormControl>
                        <span
                          className={style.areaCodePrefix}
                          aria-hidden="true"
                        >
                          +
                        </span>
                      </div>
                      <FormMessage
                        className={withRemark ? "mb-3 leading-5" : undefined}
                      />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`${name}.${index}.phoneNumber` as Path<TFieldValues>}
                  render={({ field: phoneNumberField }) => (
                    <FormItem>
                      <FormControl>
                        <Input
                          {...phoneNumberField}
                          aria-label={String(phoneLabel)}
                          className={
                            withRemark ? "!w-[156px]" : phoneInputClassName
                          }
                        />
                      </FormControl>
                      <FormMessage
                        className={withRemark ? "mb-3 leading-5" : undefined}
                      />
                    </FormItem>
                  )}
                />
              </div>
              {withRemark ? (
                <div role="cell" className="min-w-0 px-2">
                  <FormField
                    control={form.control}
                    name={`${name}.${index}.remark` as Path<TFieldValues>}
                    render={({ field: remarkField }) => (
                      <FormItem>
                        <FormControl>
                          <Input
                            {...remarkField}
                            aria-label={intl.formatMessage({
                              id: "remark",
                              defaultMessage: "备注",
                            })}
                            className={style["width-240"]}
                          />
                        </FormControl>
                        <FormMessage className="mb-3 leading-5" />
                      </FormItem>
                    )}
                  />
                </div>
              ) : null}
              <div
                role={withRemark ? "cell" : undefined}
                className={withRemark ? "px-2" : undefined}
              >
                <Button
                  type="button"
                  variant="ghost"
                  className={withRemark ? "h-8 w-[26px] p-0" : "h-8 w-8 p-0"}
                  onClick={() => onRemove(index)}
                  aria-label={intl.formatMessage({
                    id: "delete",
                    defaultMessage: "删除",
                  })}
                >
                  <Icon type="trash" />
                </Button>
              </div>
            </div>
          ))}
        </div>
        {!withRemark && arrayError ? (
          <div className="text-danger-500 text-sm">{arrayError}</div>
        ) : null}
        <Button
          type="button"
          variant="link"
          className={
            withRemark
              ? "h-9 w-fit gap-0 px-0 pt-1 pb-0 leading-8"
              : "w-fit px-0"
          }
          disabled={!addable}
          onClick={() => {
            if (addable) {
              onAdd();
            }
          }}
          icon={<Icon type="plus" />}
        >
          {addLabel}
        </Button>
        {withRemark ? <MemberListValidation message={arrayError} /> : null}
      </div>
    </FormItem>
  );
};

export const AtPersonUserListField = <TFieldValues extends FieldValues>({
  form,
  name,
  fields,
  onAdd,
  onRemove,
  label,
  addLabel,
  required,
  addable = true,
}: BaseListFieldProps<TFieldValues>) => {
  const intl = useIntl();
  const arrayError = getArrayErrorMessage(form, name);

  return (
    <FormItem className="flex flex-row gap-[10px]">
      <FormLabel required={required} className="flex h-8">
        {label}
      </FormLabel>
      <div className={style.tableSelect}>
        {fields.length ? (
          <div
            role="table"
            className="overflow-hidden rounded-sm border border-neutral-300"
          >
            <MemberTableHeader
              firstColumn={intl.formatMessage({
                id: "userId",
                defaultMessage: "用户Id",
              })}
            />
            {fields.map((field, index) => (
              <div
                key={field.id}
                role="row"
                className="grid min-h-10 grid-cols-[45%_45%_10%] items-start border-b border-neutral-200 py-1 last:border-b-0"
              >
                <div role="cell" className="min-w-0 px-2">
                  <FormField
                    control={form.control}
                    name={`${name}.${index}.userId` as Path<TFieldValues>}
                    render={({ field: userIdField }) => (
                      <FormItem>
                        <FormControl>
                          <Input
                            {...userIdField}
                            className={style["width-240"]}
                          />
                        </FormControl>
                        <FormMessage className="mb-3 leading-5" />
                      </FormItem>
                    )}
                  />
                </div>
                <div role="cell" className="min-w-0 px-2">
                  <FormField
                    control={form.control}
                    name={`${name}.${index}.remark` as Path<TFieldValues>}
                    render={({ field: remarkField }) => (
                      <FormItem>
                        <FormControl>
                          <Input
                            {...remarkField}
                            className={style["width-240"]}
                          />
                        </FormControl>
                        <FormMessage className="mb-3 leading-5" />
                      </FormItem>
                    )}
                  />
                </div>
                <div role="cell" className="px-2">
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-8 w-[26px] p-0"
                    onClick={() => onRemove(index)}
                    aria-label={intl.formatMessage({
                      id: "delete",
                      defaultMessage: "删除",
                    })}
                  >
                    <Icon type="trash" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : null}
        <Button
          type="button"
          variant="link"
          className="h-9 w-fit gap-0 px-0 pt-1 pb-0 leading-8"
          disabled={!addable}
          onClick={() => {
            if (addable) {
              onAdd();
            }
          }}
          icon={<Icon type="plus" />}
        >
          {addLabel}
        </Button>
        <MemberListValidation message={arrayError} />
      </div>
    </FormItem>
  );
};
