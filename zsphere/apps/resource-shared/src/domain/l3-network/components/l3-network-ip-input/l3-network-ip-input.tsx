import { gql, useLazyQuery } from "@apollo/client";
import { AutoComplete, type AutoCompleteOption } from "@zstack/design";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type InputHTMLAttributes,
} from "react";

const GET_FREE_IP_OF_L3_NETWORK = gql`
  query getFreeIpOfL3Network($l3NetworkUuid: String!, $ipVersion: Int) {
    getFreeIpOfL3Network(l3NetworkUuid: $l3NetworkUuid, ipVersion: $ipVersion) {
      ipv4List
      ipv6List
    }
  }
`;

interface GetFreeIpOfL3NetworkData {
  getFreeIpOfL3Network?: {
    ipv4List?: string[] | null;
    ipv6List?: string[] | null;
  } | null;
}

interface GetFreeIpOfL3NetworkVariables {
  ipVersion: 4 | 6;
  l3NetworkUuid: string;
}

interface FreeIpState {
  ips: string[];
  queryKey?: string;
}

const EMPTY_IPS: string[] = [];

export interface L3NetworkIpInputProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "onChange" | "onSelect" | "value"
> {
  dropdownPortal?: boolean;
  ipVersion?: 4 | 6;
  l3NetworkUuid?: string;
  onChange?: (value: string) => void;
  onSelect?: (option: AutoCompleteOption) => void;
  value?: string;
}

function toOptions(ips: string[]): AutoCompleteOption[] {
  return ips.map((ip) => ({
    label: ip,
    value: ip,
  }));
}

export function L3NetworkIpInput({
  className,
  dropdownPortal = true,
  ipVersion = 4,
  l3NetworkUuid,
  onChange,
  value,
  ...autoCompleteProps
}: L3NetworkIpInputProps) {
  const [queryFreeIps] = useLazyQuery<
    GetFreeIpOfL3NetworkData,
    GetFreeIpOfL3NetworkVariables
  >(GET_FREE_IP_OF_L3_NETWORK, {
    fetchPolicy: "no-cache",
  });
  const [freeIpState, setFreeIpState] = useState<FreeIpState>({ ips: [] });
  const [uncontrolledValue, setUncontrolledValue] = useState("");
  const [inputResetVersion, setInputResetVersion] = useState(0);
  const requestIdRef = useRef(0);
  const autoSelectedKeyRef = useRef<string>();
  const hasMountedRef = useRef(false);
  const internalChangeValueRef = useRef<string | null>(null);
  const inputValue = value ?? uncontrolledValue;
  const queryKey = l3NetworkUuid ? `${l3NetworkUuid}:${ipVersion}` : undefined;

  useEffect(() => {
    requestIdRef.current += 1;
    const requestId = requestIdRef.current;
    const requestQueryKey = queryKey;
    autoSelectedKeyRef.current = undefined;
    setFreeIpState({ ips: [], queryKey: requestQueryKey });

    if (!l3NetworkUuid || !requestQueryKey) {
      return;
    }

    void queryFreeIps({
      variables: {
        ipVersion,
        l3NetworkUuid,
      },
    })
      .then((result) => {
        if (requestId !== requestIdRef.current) {
          return;
        }
        const listKey = ipVersion === 4 ? "ipv4List" : "ipv6List";
        setFreeIpState({
          ips: result.data?.getFreeIpOfL3Network?.[listKey] ?? [],
          queryKey: requestQueryKey,
        });
      })
      .catch(() => {
        if (requestId === requestIdRef.current) {
          setFreeIpState({ ips: [], queryKey: requestQueryKey });
        }
      });
  }, [ipVersion, l3NetworkUuid, queryFreeIps, queryKey]);

  const freeIps =
    freeIpState.queryKey === queryKey ? freeIpState.ips : EMPTY_IPS;
  const options = useMemo(() => toOptions(freeIps), [freeIps]);

  useEffect(() => {
    if (!queryKey || options.length === 0 || inputValue) {
      return;
    }
    if (autoSelectedKeyRef.current === queryKey) {
      return;
    }

    const firstIp = options[0].value;
    autoSelectedKeyRef.current = queryKey;
    setUncontrolledValue(firstIp);
    onChange?.(firstIp);
  }, [inputValue, onChange, options, queryKey]);

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }

    if (internalChangeValueRef.current === inputValue) {
      internalChangeValueRef.current = null;
      return;
    }

    setInputResetVersion((version) => version + 1);
  }, [inputValue]);

  const handleChange = useCallback(
    (nextValue: string) => {
      internalChangeValueRef.current = nextValue;
      setUncontrolledValue(nextValue);
      onChange?.(nextValue);
    },
    [onChange],
  );

  return (
    <AutoComplete
      key={inputResetVersion}
      {...autoCompleteProps}
      className={className}
      dropdownPortal={dropdownPortal}
      options={options}
      triggerMode="focus"
      value={inputValue}
      onChange={handleChange}
    />
  );
}
