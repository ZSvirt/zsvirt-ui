interface ResourceListStubProps {
  columnKeys?: string[];
  customView?: string;
  defaultQuery?: {
    conditions?: Array<{
      key?: string;
      value?: string;
    }>;
  };
  view?: string;
}

export default function ResourceListStub({
  columnKeys,
  customView,
  defaultQuery,
  view,
}: ResourceListStubProps) {
  const conditions = defaultQuery?.conditions ?? [];
  const getConditionValue = (key: string) =>
    conditions.find((condition) => condition.key === key)?.value;

  return (
    <div
      data-column-keys={columnKeys?.join(",")}
      data-custom-view={customView}
      data-platform-service-package-uuid-condition={getConditionValue(
        "__PlatformServicePackageUuid__",
      )}
      data-primary-storage-type-condition={getConditionValue("type")}
      data-testid="resource-list-stub"
      data-view={view}
    />
  );
}
