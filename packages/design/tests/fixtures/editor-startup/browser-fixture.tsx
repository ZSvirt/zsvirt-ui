import * as React from "react";
import { createRoot } from "react-dom/client";
import { IntlProvider } from "react-intl";

import { CodeMirrorEditor } from "../../../../products/zsv/shared/components/src/code-editor";
import {
  CodeEditor,
  useCodeEditor,
} from "../../../src/components/primitive/code-editor";
import type { SupportedLanguage } from "../../../src/components/primitive/code-editor";

import "../../../src/styles/tailwind.css";

interface BoundaryProps {
  children: React.ReactNode;
}

class EditorErrorBoundary extends React.Component<
  BoundaryProps,
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    return this.state.error ? (
      <p role="alert">{this.state.error.message}</p>
    ) : (
      this.props.children
    );
  }
}

function ContextValue() {
  const { code } = useCodeEditor();
  return <output data-testid="context-value">{code}</output>;
}

function EditorFixture() {
  const [mounted, setMounted] = React.useState<"design" | "legacy" | null>(
    null,
  );
  const [designValue, setDesignValue] = React.useState('{"initial":true}');
  const [legacyValue, setLegacyValue] = React.useState('{"initial":true}');
  const [designReadonly, setDesignReadonly] = React.useState(false);
  const [legacyReadonly, setLegacyReadonly] = React.useState(false);
  const [language, setLanguage] = React.useState<SupportedLanguage>("json");
  const [fullscreen, setFullscreen] = React.useState(false);

  return (
    <main className="flex max-w-5xl flex-col gap-4 p-6 text-neutral-700">
      <h1 className="text-xl">Real editor consumer regression fixture</h1>
      <div className="flex flex-wrap gap-4">
        <button type="button" onClick={() => setMounted("design")}>
          Mount design editor
        </button>
        <button type="button" onClick={() => setMounted("legacy")}>
          Mount legacy editor
        </button>
        <button type="button" onClick={() => setDesignValue('{"external":42}')}>
          Replace design controlled value
        </button>
        <button type="button" onClick={() => setLegacyValue('{"external":42}')}>
          Replace legacy controlled value
        </button>
        <button
          type="button"
          onClick={() => setDesignReadonly((value) => !value)}
        >
          Toggle design readonly
        </button>
        <button
          type="button"
          onClick={() => setLegacyReadonly((value) => !value)}
        >
          Toggle legacy readonly
        </button>
        <button
          type="button"
          onClick={() => {
            setLanguage("python");
            setDesignValue('print("language preserved")');
          }}
        >
          Set design language python
        </button>
        <button type="button" onClick={() => setFullscreen(true)}>
          Open controlled fullscreen
        </button>
      </div>
      <output data-testid="design-value">{designValue}</output>
      <output data-testid="legacy-value">{legacyValue}</output>
      <output data-testid="fullscreen-value">{String(fullscreen)}</output>
      <EditorErrorBoundary>
        {mounted === "design" && (
          <section data-testid="design-editor" className="h-96 w-full">
            <CodeEditor
              language={language}
              value={designValue}
              onChange={setDesignValue}
              editable={!designReadonly}
              readOnly={designReadonly}
              isFullscreen={fullscreen}
              onFullscreenChange={setFullscreen}
              lineWrapping
              className="h-full w-full"
            >
              <CodeEditor.Toolbar className="items-center justify-between px-3">
                <ContextValue />
                <span data-testid="fullscreen-control">
                  <CodeEditor.FullscreenPreview
                    title="Real editor fullscreen"
                    confirmText="Apply fullscreen"
                  />
                </span>
              </CodeEditor.Toolbar>
            </CodeEditor>
          </section>
        )}
        {mounted === "legacy" && (
          <section data-testid="legacy-editor">
            <CodeMirrorEditor
              value={legacyValue}
              onChange={setLegacyValue}
              readonly={legacyReadonly}
              minimap
              border
              height={240}
              width="100%"
            />
          </section>
        )}
      </EditorErrorBoundary>
    </main>
  );
}

const root = document.getElementById("root");
if (!root) throw new Error("Missing editor fixture root");
createRoot(root).render(
  <IntlProvider locale="en" messages={{ "confirm.ok": "OK" }}>
    <EditorFixture />
  </IntlProvider>,
);
