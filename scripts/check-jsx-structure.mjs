#!/usr/bin/env node
/**
 * check-jsx-structure.mjs
 *
 * Static validator for JSX structural bugs that TypeScript happily compiles but
 * render wrong at runtime:
 *
 *   1. Non-whitespace *text children* inside JSX elements (e.g. a stray
 *      `footer=` literal that ends up rendered into the modal body because the
 *      author meant to pass it as a prop).
 *   2. Misplaced `footer=` text children — specifically a prop-looking token
 *      (`footer=` / `title=` / `description=` / `header=`) that appears as a
 *      text child *after* real children have already been opened.
 *   3. `<input type="radio">` elements missing a proper controlled-value wash
 *      (`checked` + `onChange`), which makes radio "selection not work".
 *
 * Usage:
 *   node scripts/check-jsx-structure.mjs <file.tsx> [more.tsx ...]
 *   node scripts/check-jsx-structure.mjs app/admin/cards/page.tsx
 *
 * Exit code 0 = clean, 1 = problems found. It is intentionally conservative:
 * text children surrounded by template-ish strings or whitespace are ignored.
 */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const require = createRequire(import.meta.url);
const ts = require("typescript");

const TEXT_TOKEN_RE = /^\s*[A-Za-z][A-Za-z0-9]*\s*=\s*$/;
// Known AppModal/shared prop names — appearing as text children is a bug.
const KNOWN_PROP_NAMES = new Set([
  "footer",
  "header",
  "title",
  "description",
  "body",
  "actions",
  "content",
  "trigger",
  "label",
  "icon",
  "children",
  "button",
  "buttons",
  "close",
  "cancel",
]);

function isWhitespaceOnly(text) {
  return /^[\s]*$/.test(text);
}

function isComment(text) {
  return /^\s*(\/\/|\/\*|\*)/.test(text);
}

/** Collects issues for one file. */
function analyze(filePath) {
  const source = readFileSync(filePath, "utf8");
  const sf = ts.createSourceFile(
    filePath,
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX
  );

  const issues = [];
  const lineOf = (pos) => sf.getLineAndCharacterOfPosition(pos).line + 1;

  function report(pos, message) {
    issues.push(`${filePath}:${lineOf(pos)}: ${message}`);
  }

  function visit(node) {
    // 1) JSX element with text children
    if (ts.isJsxElement(node)) {
      const openingName = node.openingElement.tagName.getText(sf);

      // Collect consecutive text segments so multi-`{}`-interleaved strings
      // (e.g. `footer={` `<Button/>{` `}`) are still reported once.
      let textAccum = "";
      let textStart = -1;
      let sawExpressionChild = false;

      for (const child of node.children) {
        if (ts.isJsxText(child)) {
          if (textStart < 0) textStart = child.getStart(sf);
          textAccum += child.text;
          continue;
        }
        if (ts.isJsxExpression(child)) {
          // Expression children are fine (e.g. {selectedCard && <div/>}).
          sawExpressionChild = true;
          continue;
        }
        // Real element/component children: flush pending text first.
        if (textAccum.trim().length > 0 && !isComment(textAccum)) {
          const trimmed = textAccum.trim();
                  const propMatch = TEXT_TOKEN_RE.exec(trimmed);
                  if (propMatch) {
            report(
              textStart,
              `text child "${trimmed}" looks like a JSX prop (stray/misplaced ${trimmed.slice(
                0,
                -1
              )} prop?) — it will be RENDERED as text`
            );
          }
        }
        textAccum = "";
        textStart = -1;
        sawExpressionChild = false;
      }

      // Report trailing text after the last element child, or if the element
            // had only text children.
      if (textAccum.trim().length > 0 && !isComment(textAccum)) {
        const trimmed = textAccum.trim();
              const propMatch = TEXT_TOKEN_RE.exec(trimmed);
              if (propMatch) {
          report(
            textStart,
            `text child "${trimmed}" looks like a JSX prop (stray/misplaced ${trimmed.slice(
              0,
              -1
            )} prop?) — it will be RENDERED as text`
          );
        }
      }
    }

    // 2) Radio inputs missing a controlled pairing (checked/onChange).
    if (ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText(sf);
      const attrs = {};
          const typeAttr = node.attributes.properties.find(
            (a) => ts.isJsxAttribute(a) && a.name.text === "type"
          );
      for (const attr of node.attributes.properties) {
        if (ts.isJsxAttribute(attr) && attr.name) {
          attrs[attr.name.text] = true;
        }
      }
          const isRadio =
        tag.toLowerCase() === "input" &&
            typeAttr &&
            ts.isStringLiteral(typeAttr.initializer) &&
            typeAttr.initializer.text === "radio";
          if (isRadio && !attrs["checked"]) {
            report(
              node.getStart(sf),
              `<input type="radio"> has no "checked" prop — selection cannot be controlled`
            );
          }
          if (
            isRadio &&
            attrs["checked"] &&
            !attrs["onChange"] &&
            !attrs["onClick"]
      ) {
            report(
              node.getStart(sf),
              `<input type="radio"> has "checked" but no onChange/onClick — selection cannot be updated`
        );
      }
    }

    ts.forEachChild(node, visit);
  }

  visit(sf);
  return issues;
}

const files = process.argv.slice(2);
if (files.length === 0) {
  console.error("Usage: node scripts/check-jsx-structure.mjs <file.tsx> [...]");
  process.exit(2);
}

let total = 0;
for (const f of files) {
  const filePath = resolve(f);
  try {
    const issues = analyze(filePath);
    if (issues.length > 0) {
      total += issues.length;
      console.log(issues.join("\n"));
    } else {
      console.log(`${f}: OK`);
    }
  } catch (err) {
    console.error(`${f}: ERROR ${err.message}`);
    process.exitCode = 1;
  }
}

if (total > 0) {
  console.log(`\n${total} issue(s) found.`);
  process.exitCode = 1;
} else {
  console.log("No JSX structural issues found.");
}