import { langs } from "@uiw/codemirror-extensions-langs";
import CodeMirror, { EditorView } from "@uiw/react-codemirror";
import type { ReactCodeMirrorProps } from "@uiw/react-codemirror";
import * as React from "react";

import type { SupportedLanguage } from "./index";

interface EditorViewProps extends Omit<ReactCodeMirrorProps, "extensions"> {
  language: SupportedLanguage;
  additionalExtensions?: ReactCodeMirrorProps["extensions"];
  lineWrapping?: boolean;
}

export default function CodeEditorView({
  language,
  additionalExtensions,
  lineWrapping = false,
  ...props
}: EditorViewProps) {
  const extensions = React.useMemo(() => {
    const result: NonNullable<ReactCodeMirrorProps["extensions"]> =
      language in langs ? [langs[language]()] : [];
    if (additionalExtensions) result.push(...additionalExtensions);
    if (lineWrapping) result.push(EditorView.lineWrapping);
    return result;
  }, [language, additionalExtensions, lineWrapping]);

  return <CodeMirror {...props} extensions={extensions} />;
}
