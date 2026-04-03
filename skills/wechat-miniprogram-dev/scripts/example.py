#!/usr/bin/env python3
"""
Minimal checker for a WeChat Mini Program (native) project layout.

Usage:
  python scripts/example.py [path]
"""

import json
import os
import sys

REQUIRED_APP_FILES = ["app.js", "app.json", "app.wxss"]
OPTIONAL_APP_FILES = ["sitemap.json", "project.config.json"]


def load_json(path):
    with open(path, "r", encoding="utf-8") as handle:
        return json.load(handle)


def normalize_page_path(page):
    return page.lstrip("/")


def check_app_files(root):
    errors = []
    warnings = []
    for name in REQUIRED_APP_FILES:
        if not os.path.isfile(os.path.join(root, name)):
            errors.append(f"Missing required file: {name}")
    for name in OPTIONAL_APP_FILES:
        if not os.path.isfile(os.path.join(root, name)):
            warnings.append(f"Optional file not found: {name}")
    return errors, warnings


def check_pages(root, pages):
    errors = []
    warnings = []
    for page in pages:
        page_path = normalize_page_path(page)
        base = os.path.join(root, page_path)
        expected_required = [base + ".js", base + ".wxml"]
        expected_optional = [base + ".wxss", base + ".json"]
        for path in expected_required:
            if not os.path.isfile(path):
                errors.append(f"Missing required page file: {path}")
        for path in expected_optional:
            if not os.path.isfile(path):
                warnings.append(f"Optional page file not found: {path}")
    return errors, warnings


def main():
    root = sys.argv[1] if len(sys.argv) > 1 else os.getcwd()
    root = os.path.abspath(root)
    print(f"Checking miniprogram root: {root}")

    app_json_path = os.path.join(root, "app.json")
    errors = []
    warnings = []

    app_errors, app_warnings = check_app_files(root)
    errors.extend(app_errors)
    warnings.extend(app_warnings)

    if not os.path.isfile(app_json_path):
        errors.append("Missing app.json; cannot read pages list.")
    else:
        try:
            data = load_json(app_json_path)
            pages = data.get("pages", [])
            if not isinstance(pages, list) or not pages:
                errors.append("app.json has no pages list.")
            else:
                page_errors, page_warnings = check_pages(root, pages)
                errors.extend(page_errors)
                warnings.extend(page_warnings)
        except json.JSONDecodeError as exc:
            errors.append(f"Invalid JSON in app.json: {exc}")

    if errors:
        print("Errors:")
        for item in errors:
            print(f"- {item}")
    if warnings:
        print("Warnings:")
        for item in warnings:
            print(f"- {item}")
    if not errors and not warnings:
        print("OK: project layout looks reasonable.")

    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
