# Vendored picomatch security patch

This directory contains picomatch 4.0.7 source with the repeated-extglob ReDoS safeguards proposed in upstream pull request #235, commit 0150ed18b7971894bfd1824c8f96d6b63c70ad1f.

The upstream pull request was closed without being merged or released by the picomatch maintainers. This is a locally maintained security patch, not an official picomatch release.

The package version is labelled 4.0.8-playground.1 so dependency scanners do not classify this patched source as vulnerable upstream 4.0.7. Keep this patch until a reviewed official upstream release supersedes it.

Regression coverage lives in src/test/picomatch-security.test.ts.
