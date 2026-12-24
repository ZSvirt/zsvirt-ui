import { useEffect } from "react";

import type { ICandidate, IQueryProps } from "../utils";
import { mergeCandidates, useFuzzyConfig } from "../utils";

type CandidateOptions = Array<Partial<ICandidate> & Pick<ICandidate, "key">>;

export function useScriptQueryConfig(
  candidates: ICandidate[],
  options: CandidateOptions,
  props?: IQueryProps,
): ICandidate[] {
  const { candidate: fuzzy, setCandidates } = useFuzzyConfig(props);
  const fields = mergeCandidates(candidates, options as ICandidate[]).filter(
    ({ key }) =>
      (props?.filteredKeys?.includes(key) ?? true) &&
      !props?.excludeKeys?.includes(key),
  );

  useEffect(() => {
    if (props?.needFuzzyQuery) setCandidates(fields);
  }, [fields, props?.needFuzzyQuery, setCandidates]);

  return props?.needFuzzyQuery && !props.excludeKeys?.includes(fuzzy.key)
    ? [fuzzy, ...fields]
    : fields;
}
