interface IItem {
  count: number;
  data: any;
}

const removeMinCountItem = (items: IItem[], retainedUuid?: string) => {
  if (items.length === 0) {
    return items;
  }

  let minCount = Infinity;
  let minIndex = -1;

  for (let i = 0; i < items.length; i++) {
    if (items[i].data.uuid !== retainedUuid && items[i].count < minCount) {
      minCount = items[i].count;
      minIndex = i;
    }
  }

  return items.filter((_, index) => index !== minIndex);
};

export const processCache = (
  uuid: string,
  cachedInstances: any[],
  setCachedInstances: (v: any) => void,
  newData: any,
) => {
  let nextCachedInstances = cachedInstances;
  const cachedInstanceIndex = cachedInstances.findIndex(
    (item) => item?.data?.uuid === uuid,
  );
  if (newData) {
    if (cachedInstanceIndex > -1) {
      nextCachedInstances = [...cachedInstances];
      nextCachedInstances[cachedInstanceIndex] = {
        data: newData,
        count: cachedInstances[cachedInstanceIndex].count + 1,
      };
    } else {
      nextCachedInstances = [...cachedInstances, { data: newData, count: 0 }];
    }
  }

  const MAX_CACHE_LENGTH = 50;

  while (nextCachedInstances.length > MAX_CACHE_LENGTH) {
    // Evict the least-used entry while preserving this write.
    nextCachedInstances = removeMinCountItem(
      nextCachedInstances,
      newData ? uuid : undefined,
    );
  }
  if (nextCachedInstances !== cachedInstances) {
    setCachedInstances(nextCachedInstances);
  }
  return nextCachedInstances.find((item) => item?.data?.uuid === uuid)?.data;
};
