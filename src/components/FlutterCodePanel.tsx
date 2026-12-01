import React, { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import mainDartCode from '../../flutter/lib/main.dart?raw';
import pubspecYamlCode from '../../flutter/pubspec.yaml?raw';

export const FlutterCodePanel: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'main.dart' | 'pubspec.yaml'>('main.dart');
  const [copied, setCopied] = useState(false);

  const code = activeTab === 'main.dart' ? mainDartCode : pubspecYamlCode;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownload = () => {
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeTab;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section
      id="flutter-code"
      className="bg-white border-[3px] border-black rounded-2xl overflow-hidden flex flex-col"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 border-b-[3px] border-black bg-[#F3F4F6]">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('main.dart')}
            className={`px-4 py-2 text-base font-bold rounded-xl border-[3px] border-black transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'main.dart'
                ? 'bg-[#15803D] text-white'
                : 'bg-white text-black'
            }`}
          >
            lib/main.dart
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('pubspec.yaml')}
            className={`px-4 py-2 text-base font-bold rounded-xl border-[3px] border-black transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'pubspec.yaml'
                ? 'bg-[#15803D] text-white'
                : 'bg-white text-black'
            }`}
          >
            pubspec.yaml
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-2 px-4 py-2 text-base font-bold text-black bg-white border-[3px] border-black rounded-xl hover:bg-neutral-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? (
              <Check className="w-5 h-5 text-[#15803D]" aria-hidden="true" />
            ) : (
              <Copy className="w-5 h-5" aria-hidden="true" />
            )}
            <span>{copied ? 'Copied' : 'Copy Code'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-2 px-4 py-2 text-base font-bold text-white bg-black border-[3px] border-black rounded-xl hover:bg-neutral-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-5 h-5" aria-hidden="true" />
            <span>Download</span>
          </button>
        </div>
      </div>

      <pre className="p-5 text-xs leading-relaxed font-mono text-black bg-white overflow-auto max-h-[540px] tabular-nums">
        <code>{code}</code>
      </pre>
    </section>
  );
};
