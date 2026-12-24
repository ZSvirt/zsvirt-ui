import React, { lazy, Suspense } from "react";

const Editor = lazy(() => import("./implementation"));

export interface IProps {
  className?: string;
  value?: string;
  onChange?: (value: string) => void;
  readonly?: boolean;
  border?: boolean;
  height?: string | number;
  width?: string | number;
  minimap?: boolean;
  title?: React.ReactNode;
  showFullscreen?: boolean;
  check?: () => void;
  options?: Record<string, unknown>;
  id?: string;
}

export default function CodeMirrorEditor(props: IProps) {
  return (
    <Suspense fallback={null}>
      <Editor {...props} />
    </Suspense>
  );
}
