import { useEffect, useMemo, useRef } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { LEGACY_ZH_EN_ENTRIES } from "@/lib/legacy-i18n-map";

const TEXT_SKIP_TAGS = new Set(["SCRIPT", "STYLE", "PRE", "CODE", "TEXTAREA"]);
const ATTR_NAMES = ["placeholder", "title", "aria-label"] as const;

const hasChinese = (value: string) => /[\u4e00-\u9fff]/.test(value);

const isSkippableTextNode = (node: Text) => {
  let parent = node.parentElement;
  while (parent) {
    if (TEXT_SKIP_TAGS.has(parent.tagName)) return true;
    parent = parent.parentElement;
  }
  return false;
};

export default function LegacyI18nBridge() {
  const { language } = useLanguage();
  const originalTextRef = useRef(new WeakMap<Text, string>());
  const originalAttrRef = useRef(
    new WeakMap<Element, Record<(typeof ATTR_NAMES)[number], string>>(),
  );

  const directMap = useMemo(
    () => new Map<string, string>(LEGACY_ZH_EN_ENTRIES),
    [],
  );

  const translator = useMemo(() => {
    return (input: string) => {
      if (!hasChinese(input)) return input;
      const direct = directMap.get(input.trim());
      if (direct) return direct;

      let output = input;
      for (const [zh, en] of LEGACY_ZH_EN_ENTRIES) {
        if (!output.includes(zh)) continue;
        output = output.split(zh).join(en);
      }
      return output;
    };
  }, [directMap]);

  useEffect(() => {
    const originalTextMap = originalTextRef.current;
    const originalAttrMap = originalAttrRef.current;
    const pendingRoots = new Set<Node>();
    let rafId = 0;

    const patchTextNode = (node: Text) => {
      if (isSkippableTextNode(node)) return;
      const current = node.nodeValue ?? "";
      if (!current.trim()) return;

      const original = originalTextMap.get(node) ?? current;
      if (!originalTextMap.has(node)) {
        originalTextMap.set(node, original);
      }

      node.nodeValue = language === "en-US" ? translator(original) : original;
    };

    const patchAttrs = (element: Element) => {
      let originalAttrs = originalAttrMap.get(element);
      if (!originalAttrs) {
        originalAttrs = {} as Record<(typeof ATTR_NAMES)[number], string>;
        originalAttrMap.set(element, originalAttrs);
      }

      for (const attr of ATTR_NAMES) {
        const attrValue = element.getAttribute(attr);
        if (!attrValue || !attrValue.trim()) continue;

        if (!originalAttrs[attr]) {
          originalAttrs[attr] = attrValue;
        }

        element.setAttribute(
          attr,
          language === "en-US"
            ? translator(originalAttrs[attr])
            : originalAttrs[attr],
        );
      }
    };

    const patchSubtree = (root: Node) => {
      if (root instanceof Text) {
        patchTextNode(root);
        return;
      }

      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let textNode = walker.nextNode();
      while (textNode) {
        patchTextNode(textNode as Text);
        textNode = walker.nextNode();
      }

      if (root instanceof Element) {
        patchAttrs(root);
      }

      if (root instanceof Element || root instanceof DocumentFragment) {
        const elements =
          root instanceof Element
            ? [root, ...Array.from(root.querySelectorAll("*"))]
            : Array.from(root.querySelectorAll("*"));
        for (const element of elements) {
          patchAttrs(element);
        }
      }
    };

    const flushPending = () => {
      rafId = 0;
      const roots = Array.from(pendingRoots);
      pendingRoots.clear();
      for (const root of roots) {
        patchSubtree(root);
      }
    };

    const schedulePatch = (root: Node) => {
      pendingRoots.add(root);
      if (rafId) return;
      rafId = window.requestAnimationFrame(flushPending);
    };

    patchSubtree(document.body);

    // In Chinese mode we only need a one-off restore patch.
    if (language !== "en-US") {
      return () => {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
        }
      };
    }

    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const addedNode of mutation.addedNodes) {
          schedulePatch(addedNode);
        }
      }
    });

    // Avoid observing characterData/attributes to prevent self-trigger feedback loops.
    observer.observe(document.body, {
      subtree: true,
      childList: true,
    });

    return () => {
      observer.disconnect();
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [language, translator]);

  return null;
}
